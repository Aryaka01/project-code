import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class HoardingRenewalPlugin {
  private readonly logger = new Logger(HoardingRenewalPlugin.name);
  // Workflow service id for Renew (Long Term Hoarding)
  private readonly SERVICE_ID = '12238.0';

  // Normalize service id strings like '12238.0' and '12238' to '12238'
  private normalizeServiceId(s?: string): string {
    if (!s) return '';
    const n = Number(String(s).trim());
    if (Number.isNaN(n)) return String(s).trim();
    return String(Math.trunc(n));
  }

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Extract license number from form data.
   * Supports multiple field naming conventions used across different hoarding forms.
   */
  private extractLicenseNumber(formData: Record<string, any>): string | null {
    const candidateKeys = [
      'licenseNumber', 'license_number', 'permissionNumber', 'permission_number',
      'registrationNumber', 'registration_number', 'refNumber', 'ref_number',
      'applicationNumber', 'application_number', 'hoarId', 'hoar_id',
      'UK-FCL-00001', 'UK-FCL-00001_0',
    ];

    for (const key of candidateKeys) {
      const value = formData?.[key];
      if (value) {
        const strValue = String(value).trim();
        if (strValue && strValue.length > 0) {
          return strValue;
        }
      }
    }
    return null;
  }

  /**
   * Handle renewal trigger for an existing hoarding submission.
   * - Attaches renewal metadata under `renewal` key in submission.fieldValue
   * - Sets submission.applicationStatus to 'P' to mark the new renewal as workflow-pending
   *   (the workflow engine and forward application queue determine the actual DV step)
   * - Stores renewal.status as 'PENDING_WITH_DV' for renewal-specific semantics
   * - Starts corresponding workflow instance via provided workflowEngine
   */
  async handleRenewalAction(params: {
    submissionId: number;
    serviceId: string;
    originalServiceId?: string;
    renewalStartDate: string;
    renewalEndDate?: string;
    userDecision?: string;
    userId: bigint;
    userRoleId: number;
    workflowEngine: any;
    tenantId: number;
    departmentId: number;
    allowEditAfterSubmit?: boolean;
  }): Promise<any> {
    if (this.normalizeServiceId(params.serviceId) !== this.normalizeServiceId(this.SERVICE_ID)) {
      throw new Error(`Plugin only handles service ${this.SERVICE_ID}`);
    }

    this.logger.log(`Processing renewal for submission ${params.submissionId}`);

    try {
      const existingSubmission = await this.prisma.applicationSubmission.findUnique({
        where: { submissionId: params.submissionId },
        select: {
          submissionId: true,
          fieldValue: true,
          refLiceneceNumber: true,
          formId: true,
          deptId: true,
          landrigionId: true,
          parentSubId: true,
          unitName: true,
          processingLevel: true,
          ipAddress: true,
          userAgent: true,
        },
      });

      if (!existingSubmission) {
        throw new BadRequestException(`Original submission ${params.submissionId} not found`);
      }

      const existingFieldValue =
        typeof existingSubmission.fieldValue === 'object'
          ? existingSubmission.fieldValue
          : {};

      const licenseNumber =
        existingSubmission.refLiceneceNumber?.trim() ||
        this.extractLicenseNumber(existingFieldValue as Record<string, any>);

      if (!licenseNumber) {
        throw new BadRequestException('License number is required for renewal');
      }

      const renewalPayload = {
        requestedDate: new Date().toISOString(),
        licenseNumber,
        renewalStartDate: params.renewalStartDate,
        renewalEndDate: params.renewalEndDate || null,
        status: 'PENDING_WITH_DV',
        userDecision: params.userDecision ?? null,
        requestedBy: String(params.userId),
        sourceServiceId: params.originalServiceId ?? params.serviceId,
        allowEditAfterSubmit: !!params.allowEditAfterSubmit,
      };

      const newFieldValue = {
        ...existingFieldValue,
        renewal: renewalPayload,
      };

      const now = new Date();
      const newSubmission = await this.prisma.applicationSubmission.create({
        data: {
          serviceId: params.serviceId,
          userId: params.userId,
          applicationStatus: 'P',
          fieldValue: newFieldValue as any,
          refLiceneceNumber: licenseNumber,
          formId: existingSubmission.formId ?? undefined,
          deptId: existingSubmission.deptId ?? params.departmentId,
          parentSubId: existingSubmission.parentSubId || existingSubmission.submissionId || 0,
          landrigionId: existingSubmission.landrigionId ?? 0,
          unitName: existingSubmission.unitName ?? '',
          processingLevel: existingSubmission.processingLevel ?? 'District',
          applicationCreatedDate: now,
          applicationUpdatedDateTime: now,
          ipAddress: existingSubmission.ipAddress ?? '127.0.0.1',
          userAgent: existingSubmission.userAgent ?? 'HoardingRenewal',
        },
      });

      this.logger.log(`Renewal submission created ${newSubmission.submissionId} with status P`);
      this.logger.log(`[RULE 39] Renewal mapped to license: ${licenseNumber}`);

      try {
        await params.workflowEngine.startInstance({
          tenantId: params.tenantId,
          departmentId: params.departmentId,
          serviceId: params.serviceId,
          applicationId: BigInt(newSubmission.submissionId),
          actorUserId: params.userId,
        });

        this.logger.log(`Workflow triggered for renewal submission ${newSubmission.submissionId}`);
      } catch (workflowErr: any) {
        this.logger.error(`Workflow start failed for renewal submission ${newSubmission.submissionId}: ${workflowErr?.message || String(workflowErr)}`);

        try {
          await this.prisma.applicationSubmission.delete({
            where: { submissionId: newSubmission.submissionId },
          });
          this.logger.log(`Rolled back orphan renewal submission ${newSubmission.submissionId}`);
        } catch (cleanupErr: any) {
          this.logger.error(`Failed to delete orphan renewal submission ${newSubmission.submissionId}: ${cleanupErr?.message || String(cleanupErr)}`);
        }

        throw workflowErr;
      }

      return {
        success: true,
        submissionId: newSubmission.submissionId,
        licenseNumber,
        message: 'Renewal submitted to workflow',
      };
    } catch (error: any) {
      this.logger.error(`Error: ${error?.message || String(error)}`);
      throw error;
    }
  }

  async getRenewalStatus(submissionId: number): Promise<any> {
    const submission = await this.prisma.applicationSubmission.findFirst({
      where: { submissionId },
      select: { serviceId: true, applicationStatus: true, fieldValue: true, refLiceneceNumber: true },
    });

    if (!submission) return null;

    // ensure the found submission belongs to this plugin's service (normalize stored value)
    if (this.normalizeServiceId(submission.serviceId) !== this.normalizeServiceId(this.SERVICE_ID)) return null;

    const fieldValue = typeof submission.fieldValue === 'object' ? submission.fieldValue : {};
    const renewalData = (fieldValue as any).renewal || null;
    const licenseNumber = submission.refLiceneceNumber?.trim() || this.extractLicenseNumber(fieldValue as Record<string, any>);

    return {
      submissionId,
      serviceId: submission.serviceId,
      applicationStatus: submission.applicationStatus,
      licenseNumber: licenseNumber || 'UNKNOWN',
      renewalStatus: renewalData?.status || 'NO_REQUEST',
      renewalDetails: renewalData,
    };
  }

  /**
   * RULE 3: Handle renewal trigger with edited form data
   * - Creates a new renewal submission for the edited form
   * - Attaches renewal metadata
   * - Sets status to 'P' (pending) for workflow
   * - Triggers workflow → Document Verifier
   */
  async handleRenewalFromEditedForm(params: {
    submissionId: number;
    serviceId: string;
    originalServiceId?: string;
    renewalStartDate: string;
    renewalEndDate?: string;
    userDecision?: string;
    editedFormData: Record<string, any>;
    userId: bigint;
    userRoleId: number;
    workflowEngine: any;
    tenantId: number;
    departmentId: number;
  }): Promise<any> {
    if (params.serviceId !== this.SERVICE_ID) {
      throw new Error(`Plugin only handles service ${this.SERVICE_ID}`);
    }

    this.logger.log(`Processing renewal with edited form for submission ${params.submissionId}`);

    try {
      const existingSubmission = await this.prisma.applicationSubmission.findUnique({
        where: { submissionId: params.submissionId },
        select: {
          submissionId: true,
          fieldValue: true,
          refLiceneceNumber: true,
          formId: true,
          deptId: true,
          landrigionId: true,
          parentSubId: true,
          unitName: true,
          processingLevel: true,
          ipAddress: true,
          userAgent: true,
        },
      });

      if (!existingSubmission) {
        throw new BadRequestException(`Original submission ${params.submissionId} not found`);
      }

      const existingFieldValue =
        typeof existingSubmission.fieldValue === 'object'
          ? existingSubmission.fieldValue
          : {};

      const licenseNumber =
        existingSubmission.refLiceneceNumber?.trim() ||
        this.extractLicenseNumber(existingFieldValue as Record<string, any>);

      if (!licenseNumber) {
        throw new BadRequestException('License number is required for renewal');
      }

      const renewalPayload = {
        requestedDate: new Date().toISOString(),
        licenseNumber,
        renewalStartDate: params.renewalStartDate,
        renewalEndDate: params.renewalEndDate || null,
        status: 'PENDING_WITH_DV',
        userDecision: params.userDecision ?? null,
        requestedBy: String(params.userId),
        sourceServiceId: params.originalServiceId ?? params.serviceId,
        editedFields: Object.keys(params.editedFormData), // Track which fields were edited
      };

      // Merge edited form data with renewal metadata
      const newFieldValue = {
        ...params.editedFormData,
        renewal: renewalPayload,
      };

      const now = new Date();
      const newSubmission = await this.prisma.applicationSubmission.create({
        data: {
          serviceId: params.serviceId,
          userId: params.userId,
          applicationStatus: 'P',
          fieldValue: newFieldValue as any,
          refLiceneceNumber: licenseNumber,
          formId: existingSubmission.formId ?? undefined,
          deptId: existingSubmission.deptId ?? params.departmentId,
          parentSubId: existingSubmission.parentSubId || existingSubmission.submissionId || 0,
          landrigionId: existingSubmission.landrigionId ?? 0,
          unitName: existingSubmission.unitName ?? '',
          processingLevel: existingSubmission.processingLevel ?? 'District',
          applicationCreatedDate: now,
          applicationUpdatedDateTime: now,
          ipAddress: existingSubmission.ipAddress ?? '127.0.0.1',
          userAgent: existingSubmission.userAgent ?? 'HoardingRenewal',
        },
      });

      this.logger.log(`Renewal data stored for new submission ${newSubmission.submissionId} and status set to P`);
      this.logger.log(`[RULE 3] Edited fields: ${Object.keys(params.editedFormData).join(', ')}`);
      this.logger.log(`[RULE 39] Renewal mapped to license: ${licenseNumber || 'UNKNOWN'}`);

      try {
        await params.workflowEngine.startInstance({
          tenantId: params.tenantId,
          departmentId: params.departmentId,
          serviceId: params.serviceId,
          applicationId: BigInt(newSubmission.submissionId),
          actorUserId: params.userId,
        });

        this.logger.log(`Workflow triggered for edited renewal submission ${newSubmission.submissionId}`);
      } catch (workflowErr: any) {
        this.logger.error(`Workflow start failed for edited renewal submission ${newSubmission.submissionId}: ${workflowErr?.message || String(workflowErr)}`);

        try {
          await this.prisma.applicationSubmission.delete({
            where: { submissionId: newSubmission.submissionId },
          });
          this.logger.log(`Rolled back orphan edited renewal submission ${newSubmission.submissionId}`);
        } catch (cleanupErr: any) {
          this.logger.error(`Failed to delete orphan edited renewal submission ${newSubmission.submissionId}: ${cleanupErr?.message || String(cleanupErr)}`);
        }

        throw workflowErr;
      }

      return {
        success: true,
        submissionId: newSubmission.submissionId,
        licenseNumber,
        message: 'Renewal with edited form submitted to workflow',
      };
    } catch (error: any) {
      this.logger.error(`Error: ${error?.message || String(error)}`);
      throw error;
    }
  }
}

