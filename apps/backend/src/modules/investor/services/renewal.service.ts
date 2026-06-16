import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HoardingRenewalPlugin } from './plugins/hoarding-renewal.plugin';
import { WorkflowBuilderEngineService } from '../../workflow-builder/workflow-builder-engine.service';
import { WorkflowRuntimeService } from '../../workflow-runtime/workflow-runtime.service';

const RENEWAL_WORKFLOW_MAP: Record<string, string> = {
  // Original hoarding license (12224) should route renewal requests to hoarding renewal workflow (12238.0)
  '12224': '12238.0',
  '12238': '12238.0',
};

@Injectable()
export class RenewalService {
  private readonly logger = new Logger(RenewalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly hoardingRenewalPlugin: HoardingRenewalPlugin,
    private readonly workflowEngine: WorkflowBuilderEngineService,
    private readonly workflowRuntime: WorkflowRuntimeService,
  ) {}

  private normalizeServiceId(serviceId: string): string {
    return String(serviceId).trim().replace(/\.0$/, '');
  }

  private resolveRenewalServiceId(serviceId: string): string {
    const normalized = this.normalizeServiceId(serviceId);
    return RENEWAL_WORKFLOW_MAP[normalized] ?? `${normalized}.0`;
  }

  /**
   * Extract license number/identifier from submission form data.
   * Searches common field codes used for license identifiers across different hoarding forms.
   * Supports camelCase, snake_case, and UK-FCL naming conventions.
   */
  private getSystemLicenseNumber(submission: { refLiceneceNumber?: string | null }): string | null {
    const license = submission?.refLiceneceNumber;
    if (!license || typeof license !== 'string') return null;
    const trimmed = license.trim();
    return trimmed.length ? trimmed : null;
  }

  private parseDateString(dateString: any): Date | null {
    if (dateString === undefined || dateString === null) return null;
    const trimmed = String(dateString).trim();
    if (!trimmed) return null;

    const ddmmyyyy = /^([0-3]\d)\/([0-1]\d)\/(\d{4})$/;
    const yyyymmdd = /^(\d{4})-([0-1]\d)-([0-3]\d)$/;

    let match = trimmed.match(ddmmyyyy);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3]);
      const parsed = new Date(year, month - 1, day);
      if (parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day) {
        return parsed;
      }
      return null;
    }

    match = trimmed.match(yyyymmdd);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const parsed = new Date(year, month - 1, day);
      if (parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day) {
        return parsed;
      }
      return null;
    }

    return null;
  }

  private parseLicenseEndDate(formData: any): Date | null {
    const candidateKeys = [
      'permissionEndDate',
      'licenseEndDate',
      'endDate',
      'permission_end_date',
      'license_end_date',
      'end_date',
      'validity_end_date',
      'UK-FCL-00234_0',
    ];

    for (const key of candidateKeys) {
      const value = formData?.[key];
      const parsed = this.parseDateString(value);
      if (parsed) return parsed;
    }
    return null;
  }

  private formatDateToISO(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Compute renewal start date server-side:
   * - If the existing license is active (end date >= today): start = licenseEndDate + 1 day
   * - If expired or no end date: start = today
   */
  private computeRenewalStartDateFromLicense(fieldValue: any): Date {
    const licenseEndDate = this.parseLicenseEndDate(fieldValue);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (licenseEndDate) {
      const endDateObj = new Date(licenseEndDate);
      endDateObj.setHours(23, 59, 59, 999);
      if (endDateObj >= today) {
        const nextDay = new Date(endDateObj);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);
        return nextDay;
      }
    }

    return today;
  }

  /**
   * RULE 26: Renewal shall be allowed only for licenses in "active booking" or expired state.
   * CRITICAL FIX: Validates the ORIGINAL license being renewed (excludes current renewal submission).
   * - License must exist in the user's submissions
   * - License must be in status 'A' (active booking) OR already expired
   * - Rejects if license is in rejected/cancelled state
   * - Does NOT validate against the renewal submission itself
   */
  private async validateLicenseReference(
    userId: bigint,
    licenseNumber: string | null,
    currentSubmissionId: number,
  ): Promise<void> {
    if (!licenseNumber) {
      throw new BadRequestException('License number is not available for this application. Renewals are allowed only after payment and license issuance.');
    }

    // Find the ORIGINAL hoarding license record (New Hoarding workflow: 12224)
    // Do NOT validate against other renewal submissions — we must reference the issued license.
    const existingLicense = await this.prisma.applicationSubmission.findFirst({
      where: {
        userId,
        serviceId: { in: ['12224', '12224.0'] }, // Original Hoarding permission service
        refLiceneceNumber: licenseNumber,
        submissionId: { not: currentSubmissionId }, // RULE 26: Validate original license, not renewal submission
      },
      select: { submissionId: true, applicationStatus: true, fieldValue: true },
      orderBy: { applicationCreatedDate: 'desc' },
    });

    if (!existingLicense) {
      throw new BadRequestException(
        'Renewal cannot proceed because the selected application does not have an issued license. Per SRS, renewal is allowed only after payment and license issuance.'
      );
    }

    const status = String(existingLicense.applicationStatus || '').toUpperCase();
    const rejectedOrCancelledStatuses = new Set([
      'R',
      'REJECT',
      'REJECTED',
      'RBI',
      'REVERTED',
      'CN',
      'CANCELLED',
    ]);

    if (rejectedOrCancelledStatuses.has(status)) {
      throw new BadRequestException('Renewal not allowed. The referenced license has been rejected or cancelled.');
    }

    const fieldValue = typeof existingLicense.fieldValue === 'object' ? existingLicense.fieldValue : {};
    const licenseEndDate = this.parseLicenseEndDate(fieldValue);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiredLicenseDate = licenseEndDate ? new Date(licenseEndDate) : null;
    if (expiredLicenseDate) expiredLicenseDate.setHours(23, 59, 59, 999);
    const hasExpiredLicense = Boolean(expiredLicenseDate && expiredLicenseDate < today);

    const validStatuses = new Set(['A']); // Active booking only
    if (!validStatuses.has(status) && !hasExpiredLicense) {
      throw new BadRequestException(
        'Renewal cannot proceed because the referenced issued license is not in an eligible state. Per SRS, only licenses in active booking status or expired by their validity end date may be renewed.'
      );
    }
  }

  /**
   * RULE 39: Maintain unique mapping between original license and its renewal applications.
   * - Prevent duplicate active renewals for the same license
   * - Only one renewal can be in progress (status P/Pending) at a time for a license
   */
  private async validateUniqueLicenseRenewal(
    userId: bigint,
    licenseNumber: string | null,
    currentSubmissionId: number,
  ): Promise<void> {
    if (!licenseNumber) return;

    const allSubmissions = await this.prisma.applicationSubmission.findMany({
      where: {
        userId,
        serviceId: { in: ['12238', '12238.0'] },
        refLiceneceNumber: licenseNumber,
        submissionId: { not: currentSubmissionId }, // Exclude current submission
      },
      select: {
        submissionId: true,
        applicationStatus: true,
        fieldValue: true,
        applicationCreatedDate: true,
      },
      orderBy: { applicationCreatedDate: 'desc' },
    });

    const blockingRenewalStatuses = new Set([
      'DRAFT',
      'PENDING_WITH_DV',
      'PENDING',
      'CORRECTION_REQUESTED',
      'CORRECTION-REQUESTED',
      'CORRECTION_REQUEST',
      'CORRECTION',
    ]);

    const blockingSubmissionStatuses = new Set([
      'D',
      'DRAFT',
      'CN',
      'CORRECTION_REQUESTED',
      'CORRECTION-REQUESTED',
      'CORRECTION_REQUEST',
      'CORRECTION',
      'P',
      'PENDING',
    ]);

    for (const submission of allSubmissions) {
      const fieldValue = typeof submission.fieldValue === 'object' ? submission.fieldValue : {};
      const renewal = (fieldValue as any)?.renewal;
      const renewalStatus = renewal?.status ? String(renewal.status).toUpperCase() : null;
      const submissionStatus = String(submission.applicationStatus || '').toUpperCase();

      const isBlockingRenewal =
        (renewal && renewalStatus && blockingRenewalStatuses.has(renewalStatus)) ||
        blockingSubmissionStatuses.has(submissionStatus);

      if (isBlockingRenewal) {
        throw new BadRequestException(
          `A renewal application already exists for this license (Submission #${submission.submissionId}) and is in draft, pending, or correction requested status. ` +
          `Please complete or withdraw the existing renewal before requesting a new one.`
        );
      }
    }
  }

  async submitRenewalRequest(
    userId: bigint,
    userRoleId: number,
    dto: any,
    ipAddress: string,
    userAgent: string,
  ): Promise<any> {
    if (!userId || userId <= 0) throw new BadRequestException('Invalid user ID');
    if (!dto?.submissionId || dto.submissionId <= 0) throw new BadRequestException('Invalid submission ID');
    if (!dto?.serviceId) throw new BadRequestException('Service ID is required');

    const submission = await this.prisma.applicationSubmission.findUnique({
      where: { submissionId: dto.submissionId },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    if (submission.userId !== userId) {
      throw new BadRequestException('You do not have permission to renew this application');
    }

    // CRITICAL: If user explicitly declines renewal, return immediately without validating license.
    // User decision to decline should be respected regardless of renewal eligibility.
    if (dto.userDecision && String(dto.userDecision).trim().toLowerCase() === 'no') {
      return { success: true, message: 'User declined renewal' };
    }

    const invalidCurrentStatuses = new Set([
      'R',
      'REJECT',
      'REJECTED',
      'RBI',
      'REVERTED',
      'CN',
      'CANCELLED',
    ]);
    const currentStatus = String(submission.applicationStatus || '').toUpperCase();
    if (invalidCurrentStatuses.has(currentStatus)) {
      throw new BadRequestException('Renewal cannot be initiated for a rejected or cancelled application.');
    }

    const licenseNumber = this.getSystemLicenseNumber(submission);
    if (!licenseNumber) {
      throw new BadRequestException('This application does not have a generated license number. Renewal is only allowed after payment and license issuance.');
    }

    await this.validateLicenseReference(userId, licenseNumber, dto.submissionId);
    await this.validateUniqueLicenseRenewal(userId, licenseNumber, dto.submissionId);

    // Proceed with renewal processing for 'yes' or unspecified decision

    // Compute renewal start date server-side using original submission's license end date
    const submissionFieldValue = typeof submission.fieldValue === 'object' ? submission.fieldValue : {};
    const computedStart = this.computeRenewalStartDateFromLicense(submissionFieldValue);
    const computedStartStr = this.formatDateToISO(computedStart);

    // If frontend provided start/end dates, still validate them, otherwise use computed values
    let finalStartStr = computedStartStr;
    let finalEndStr: string | undefined = undefined;

    if (dto.renewalStartDate) {
      const parsed = this.parseDateString(dto.renewalStartDate);
      if (!parsed) throw new BadRequestException('Renewal start date must be in dd/MM/yyyy or yyyy-MM-dd format.');
      const today = new Date(); today.setHours(0,0,0,0);
      if (parsed < today) throw new BadRequestException('Renewal start date cannot be in the past');
      // Enforce server-computed minimum start (license end + 1 when active, else today)
      if (parsed < computedStart) {
        const minStr = this.formatDateToISO(computedStart);
        throw new BadRequestException(`Renewal start date must be on or after ${minStr}`);
      }
      finalStartStr = this.formatDateToISO(parsed);
    }

    if (dto.renewalEndDate) {
      const parsedEnd = this.parseDateString(dto.renewalEndDate);
      if (!parsedEnd) throw new BadRequestException('Renewal end date must be in dd/MM/yyyy or yyyy-MM-dd format.');
      const parsedStart = new Date(finalStartStr);
      if (parsedEnd <= parsedStart) throw new BadRequestException('Renewal end date must be after start date');
      finalEndStr = this.formatDateToISO(parsedEnd);
    }

    const workflowServiceId = this.resolveRenewalServiceId(String(dto.serviceId || submission.serviceId));

    // Route to plugin based on workflowServiceId
    switch (workflowServiceId) {
      case '12238.0':
        return this.hoardingRenewalPlugin.handleRenewalAction({
          submissionId: dto.submissionId,
          serviceId: workflowServiceId,
          originalServiceId: String(submission.serviceId || ''),
          renewalStartDate: finalStartStr,
          renewalEndDate: finalEndStr,
          userDecision: dto.userDecision ? String(dto.userDecision).trim().toLowerCase() : undefined,
          userId,
          userRoleId,
          workflowEngine: this.workflowEngine,
          tenantId: 1,
          departmentId: Number(submission.deptId || 0),
          allowEditAfterSubmit: dto.allowEditAfterSubmit === 'true' || dto.allowEditAfterSubmit === true,
        });

      default:
        throw new BadRequestException(`Renewal workflow not configured for service ${dto.serviceId}`);
    }
  }

  async getRenewalStatus(userId: bigint, submissionId: number) {
    const submission = await this.prisma.applicationSubmission.findFirst({
      where: { submissionId, userId },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    const fieldValue = typeof submission.fieldValue === 'object' ? submission.fieldValue : {};
    const renewalData = (fieldValue as any).renewal || null;

    return {
      submissionId,
      serviceId: submission.serviceId,
      applicationStatus: submission.applicationStatus,
      renewalStatus: renewalData?.status || 'NO_REQUEST',
      renewalDetails: renewalData,
    };
  }

  /**
   * RULE 3: Submit renewal with edited form data
   * - User edited the form fields in a cloned draft
   * - Validate license eligibility against the ORIGINAL submission (authoritative license record)
   * - Use edited form data from the cloned draft for the renewal
   * - Attach renewal metadata with dates
   * - Trigger workflow to Document Verifier
   */
  async submitRenewalFromEditedForm(
    userId: bigint,
    userRoleId: number,
    dto: {
      submissionId: number;
      serviceId: string;
      originalSubmissionId?: number;
      renewalStartDate: string;
      renewalEndDate?: string;
      userDecision?: string;
      editedFormData: Record<string, any>;
    },
    ipAddress: string,
    userAgent: string,
  ): Promise<any> {
    if (!userId || userId <= 0) throw new BadRequestException('Invalid user ID');
    if (!dto?.submissionId || dto.submissionId <= 0) throw new BadRequestException('Invalid submission ID');
    if (!dto?.serviceId) throw new BadRequestException('Service ID is required');
    if (!dto?.editedFormData) throw new BadRequestException('Edited form data is required');

    // The draft submission (contains edited form data)
    const draftSubmission = await this.prisma.applicationSubmission.findUnique({
      where: { submissionId: dto.submissionId },
    });
    if (!draftSubmission) throw new NotFoundException('Draft submission not found');

    if (draftSubmission.userId !== userId) {
      throw new BadRequestException('You do not have permission to renew this application');
    }

    // The original submission (authoritative license reference)
    // If originalSubmissionId provided, use it; otherwise use the draft itself
    const originalSubmissionId = dto.originalSubmissionId || dto.submissionId;
    let originalSubmission = draftSubmission;
    
    if (originalSubmissionId !== dto.submissionId) {
      const fetchedOriginal = await this.prisma.applicationSubmission.findUnique({
        where: { submissionId: originalSubmissionId },
      });
      if (!fetchedOriginal) throw new NotFoundException('Original submission not found');
      if (fetchedOriginal.userId !== userId) {
        throw new BadRequestException('You do not have permission to access the original submission');
      }
      originalSubmission = fetchedOriginal;
    }

    const invalidCurrentStatuses = new Set([
      'R',
      'REJECT',
      'REJECTED',
      'RBI',
      'REVERTED',
      'CN',
      'CANCELLED',
    ]);
    const currentStatus = String(originalSubmission.applicationStatus || '').toUpperCase();
    if (invalidCurrentStatuses.has(currentStatus)) {
      throw new BadRequestException('Renewal cannot be initiated for a rejected or cancelled application.');
    }

    // CRITICAL: Extract license from ORIGINAL submission (authoritative source)
    const licenseNumber = this.getSystemLicenseNumber(originalSubmission);
    if (!licenseNumber) {
      throw new BadRequestException('This application does not have a generated license number. Renewal is only allowed after payment and license issuance.');
    }

    // Validate against ORIGINAL submission's license
    await this.validateLicenseReference(userId, licenseNumber, originalSubmissionId);
    await this.validateUniqueLicenseRenewal(userId, licenseNumber, originalSubmissionId);


    // If frontend sent an explicit user decision 'NO', do not create a renewal
    if (dto.userDecision && String(dto.userDecision).trim().toLowerCase() === 'no') {
      return { success: true, message: 'User declined renewal' };
    }

    // Compute renewal start date from ORIGINAL submission's license end date
    const originalFieldValue = typeof originalSubmission.fieldValue === 'object' ? originalSubmission.fieldValue : {};
    const computedStart = this.computeRenewalStartDateFromLicense(originalFieldValue);
    const computedStartStr = this.formatDateToISO(computedStart);

    // If frontend provided dates, validate them; otherwise use computed
    let finalStartStr = computedStartStr;
    let finalEndStr: string | undefined = undefined;

    if (dto.renewalStartDate) {
      const parsed = this.parseDateString(dto.renewalStartDate);
      if (!parsed) throw new BadRequestException('Renewal start date must be in dd/MM/yyyy or yyyy-MM-dd format.');
      const today = new Date(); today.setHours(0,0,0,0);
      if (parsed < today) throw new BadRequestException('Renewal start date cannot be in the past');
      // Enforce server-computed minimum start (license end + 1 when active, else today)
      if (parsed < computedStart) {
        const minStr = this.formatDateToISO(computedStart);
        throw new BadRequestException(`Renewal start date must be on or after ${minStr}`);
      }
      finalStartStr = this.formatDateToISO(parsed);
    }

    if (dto.renewalEndDate) {
      const parsedEnd = this.parseDateString(dto.renewalEndDate);
      if (!parsedEnd) throw new BadRequestException('Renewal end date must be in dd/MM/yyyy or yyyy-MM-dd format.');
      const parsedStart = new Date(finalStartStr);
      if (parsedEnd <= parsedStart) throw new BadRequestException('Renewal end date must be after start date');
      finalEndStr = this.formatDateToISO(parsedEnd);
    }

    const workflowServiceId = this.resolveRenewalServiceId(String(dto.serviceId || originalSubmission.serviceId));

    // Route to plugin with edited form data
    switch (workflowServiceId) {
      case '12238.0':
        return this.hoardingRenewalPlugin.handleRenewalFromEditedForm({
          submissionId: dto.submissionId,
          serviceId: workflowServiceId,
          originalServiceId: String(originalSubmission.serviceId || ''),
          renewalStartDate: finalStartStr,
          renewalEndDate: finalEndStr,
          editedFormData: dto.editedFormData,
          userId,
          userRoleId,
          workflowEngine: this.workflowEngine,
          tenantId: 1,
          departmentId: Number(originalSubmission.deptId || 0),
        });

      default:
        throw new BadRequestException(`Renewal workflow not configured for service ${dto.serviceId}`);
    }
  }
}
