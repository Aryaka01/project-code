import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, user_type } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ResponseHelper } from '../../common/response.helper';
import { MailService } from '../mail/mail.service';
import { v4 as uuidv4 } from 'uuid';

type UserLogType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'REGISTER'
  | 'ACCOUNT_DEACTIVATED'
  | 'ACCOUNT_REACTIVATED'
  | 'EMAIL_VERIFICATION_SENT'
  | 'EMAIL_VERIFIED'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED';

type RegistrationContext = {
  tenantId: number | null;
  projectId: number | null;
};

type VerificationDispatchReason = 'register' | 'resend';

function generateIuid(): string {
  const n = Math.floor(10_000_000 + Math.random() * 89_999_999);
  return String(n);
}

const userBaseSelect = {
  id: true,
  email: true,
  password_hash: true,
  salt: true,
  user_type: true,
  role_id: true,
  tenant_id: true,
  project_id: true,
  is_email_verified: true,
  last_login_at: true,
  deleted_at: true,
};

const roleSelect = {
  id: true,
  name: true,
};

const tenantSelect = {
  slug: true,
  name: true,
  logo_url: true,
  availableThemes: true,
};

const assignmentSelect = {
  tenant_id: true,
  project_id: true,
  tenant: {
    select: tenantSelect,
  },
};

const investorProfileSelect = {
  id: true,
  uid: true,
  first_name: true,
  last_name: true,
  pan_card: true,
  adhaar_number: true,
  mobile_number: true,
  country_name: true,
  state_name: true,
  city_name: true,
  district_name: true,
  pin_code: true,
  address: true,
  legal_entity_name: true,
  cons_pan_card: true,
  cons_first_name: true,
  cons_last_name: true,
  cons_mobile_number: true,
  cons_email: true,
  cons_country_name: true,
  cons_state_name: true,
};

const departmentUserSelect = {
  id: true,
  full_name: true,
  email: true,
  mobile: true,
  dept_id: true,
  district_id: true,
  office_id: true,
};

const authUserSelect = {
  ...userBaseSelect,
  investor_profile: {
    select: investorProfileSelect,
  },
  department_user: {
    select: departmentUserSelect,
  },
  role: {
    select: roleSelect,
  },
  tenant: {
    select: tenantSelect,
  },
  assignments: {
    where: { is_active: true },
    orderBy: { valid_from: 'desc' as const },
    take: 1,
    select: assignmentSelect,
  },
};

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.users.findFirst({
      where: { email: dto.email, deleted_at: null },
      select: userBaseSelect,
    });

    if (existing) {
      if (existing.is_email_verified === 0) {
        throw new ConflictException('EMAIL_EXISTS_UNVERIFIED');
      }
      throw new ConflictException('Email already exists');
    }

    const existingMobileUser = await this.findExistingUserByMobile(dto.mobile);
    if (existingMobileUser) {
      throw new ConflictException('Mobile already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const roleId = await this.resolveRegistrationRoleId(dto);
    const registrationUserType = this.resolveRegistrationUserType(dto);
    const registrationContext = this.resolveRegistrationContext(dto);
    this.validateCommonRegistrationData(dto);

    if (registrationUserType === 'DEPARTMENT') {
      this.validateDepartmentRegistrationData(dto);
    }

    const user = await this.prisma.users.create({
      data: {
        email: dto.email,
        password_hash: passwordHash,
        password_algo: 'argon2',
        user_type: registrationUserType,
        is_email_verified: this.getInitialEmailVerificationStatus(),
        role_id: roleId,
        tenant_id: registrationContext.tenantId,
        project_id: registrationContext.projectId,
      },
      select: userBaseSelect,
    });

    if (registrationUserType === 'DEPARTMENT') {
      await this.createDepartmentUserIfMissing(user.id, dto);
    } else {
      await this.createInvestorProfileIfMissing(user.id, dto, registrationContext);
    }
    await this.logUserEvent(
      user.id,
      user.email,
      'REGISTER',
      'User registered',
      registrationUserType,
    );
    const activationDispatch = await this.dispatchActivationLink(user, 'register');

    return {
      accessToken: this.generateToken(user),
      user: this.mapUserResponse(user),
      ...activationDispatch,
    };
  }

  async login(dto: LoginDto) {
    try {
      const user = await this.prisma.users.findFirst({
        where: { email: dto.email, deleted_at: null },
        select: authUserSelect,
      });

      if (!user) {
        await this.logUserEvent(
          null,
          dto.email,
          'LOGIN_FAILED',
          'User not found',
        );
        throw new UnauthorizedException('Invalid credentials');
      }

      if (user.is_email_verified === 0) {
        await this.logUserEvent(
          user.id,
          user.email,
          'LOGIN_FAILED',
          'Email not verified',
        );
        throw new UnauthorizedException('Email not verified');
      }

      if (!user.password_hash) {
        await this.logUserEvent(
          user.id,
          user.email,
          'LOGIN_FAILED',
          'Password not set',
        );
        throw new UnauthorizedException('Invalid credentials');
      }

      const passwordValid = await bcrypt.compare(
        dto.password,
        user.password_hash,
      );

      if (!passwordValid) {
        await this.logUserEvent(
          user.id,
          user.email,
          'LOGIN_FAILED',
          'Invalid password',
        );
        throw new UnauthorizedException('Invalid credentials');
      }

      await this.prisma.users.update({
        where: { id: user.id },
        data: { last_login_at: new Date() },
        select: { id: true },
      });

      await this.logUserEvent(
        user.id,
        user.email,
        'LOGIN_SUCCESS',
        'User logged in',
      );

      const resources = user.role_id
        ? await this.getResourcesForRole(user.role_id)
        : [];

      return ResponseHelper.success('Login successful', {
        accessToken: this.generateToken(user),
        user: this.mapUserResponse(user),
        profile: this.mapProfile(user),
        resources,
      });
    } catch (error: any) {
      if (error instanceof UnauthorizedException) {
        return ResponseHelper.error(error.message);
      }
      return ResponseHelper.error('Login failed', {
        message: error.message,
        stack:
          process.env.NODE_ENV === 'development' ? error.stack : undefined,
      });
    }
  }

  async getCurrentUser(userId: bigint) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: authUserSelect,
    });

    if (!user || user.deleted_at) {
      throw new UnauthorizedException('User not found');
    }

    const resources = user.role_id
      ? await this.getResourcesForRole(user.role_id)
      : [];

    return {
      user: this.mapUserResponse(user),
      profile: this.mapProfile(user),
      resources,
    };
  }

  async updateCurrentInvestorProfile(userId: bigint, dto: UpdateProfileDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        ...userBaseSelect,
        investor_profile: {
          select: investorProfileSelect,
        },
      },
    });

    if (!user || user.deleted_at) {
      throw new UnauthorizedException('User not found');
    }

    if (user.user_type !== 'INVESTOR' || !user.investor_profile) {
      throw new BadRequestException('Profile update is only available for investor accounts');
    }

    await this.prisma.investor_profiles.update({
      where: { user_id: userId },
      data: {
        ...(dto.firstName !== undefined && { first_name: dto.firstName.trim() }),
        ...(dto.lastName !== undefined && { last_name: dto.lastName.trim() }),
        ...(dto.countryName !== undefined && { country_name: dto.countryName.trim() }),
        ...(dto.stateName !== undefined && { state_name: dto.stateName.trim() }),
        ...(dto.cityName !== undefined && { city_name: dto.cityName.trim() }),
        ...(dto.districtName !== undefined && { district_name: dto.districtName.trim() }),
        ...(dto.pinCode !== undefined && { pin_code: dto.pinCode.trim() }),
        ...(dto.address !== undefined && { address: dto.address.trim() }),
        ...(dto.panCard !== undefined && { pan_card: dto.panCard.trim() || null }),
        ...(dto.adhaarNumber !== undefined && { adhaar_number: dto.adhaarNumber.trim() || null }),
        ...(dto.legalEntityName !== undefined && {
          legal_entity_name: dto.legalEntityName.trim() || null,
        }),
        ...(dto.consPanCard !== undefined && {
          cons_pan_card: dto.consPanCard.trim() || null,
        }),
        ...(dto.consFirstName !== undefined && {
          cons_first_name: dto.consFirstName.trim() || null,
        }),
        ...(dto.consLastName !== undefined && {
          cons_last_name: dto.consLastName.trim() || null,
        }),
        ...(dto.consCountryName !== undefined && {
          cons_country_name: dto.consCountryName.trim() || null,
        }),
        ...(dto.consStateName !== undefined && {
          cons_state_name: dto.consStateName.trim() || null,
        }),
      },
    });

    return ResponseHelper.success('Profile updated successfully');
  }

  async changePassword(userId: bigint, dto: ChangePasswordDto) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: userBaseSelect,
    });

    if (!user || user.deleted_at) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.password_hash) {
      throw new BadRequestException('Password update is not available for this account');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      dto.currentPassword,
      user.password_hash,
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from current password');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.newPassword, salt);

    await this.prisma.users.update({
      where: { id: userId },
      data: {
        password_hash: passwordHash,
        salt,
      },
      select: { id: true },
    });

    return ResponseHelper.success('Password updated successfully');
  }

  private generateToken(user: any): string {
    const payload = {
      sub: user.id.toString(),
      email: user.email,
      userType: user.user_type,
    };
    return this.jwtService.sign(payload);
  }

  private mapUserResponse(user: any) {
    const activeAssignment = Array.isArray(user.assignments) ? user.assignments[0] : null;
    const tenant = activeAssignment?.tenant ?? user.tenant ?? null;
    const tenantId = activeAssignment?.tenant_id ?? user.tenant_id ?? null;
    const projectId = activeAssignment?.project_id ?? user.project_id ?? null;
    const tenantSource = activeAssignment?.tenant_id ? 'assignment' : user.tenant_id ? 'user' : null;

    return {
      id: user.id.toString(),
      email: user.email,
      userType: user.user_type,
      isEmailVerified: user.is_email_verified,
      lastLoginAt: user.last_login_at,
      roleId: user.role_id,
      roleName: user.role?.name,
      tenantId: tenantId ? Number(tenantId) : null,
      projectId: projectId ? Number(projectId) : null,
      tenantSlug: tenant?.slug ?? null,
      tenantName: tenant?.name ?? null,
      logoUrl: tenant?.logo_url ?? null,
      availableThemes: tenant?.availableThemes ?? [],
      tenantSource,
      userTenantId: user.tenant_id ? Number(user.tenant_id) : null,
      userProjectId: user.project_id ? Number(user.project_id) : null,
      assignmentTenantId: activeAssignment?.tenant_id ? Number(activeAssignment.tenant_id) : null,
      assignmentProjectId: activeAssignment?.project_id ? Number(activeAssignment.project_id) : null,
    };
  }

  private mapProfile(user: any) {
    if (user.user_type === 'INVESTOR' && user.investor_profile) {
      return {
        id: user.investor_profile.id.toString(),
        firstName: user.investor_profile.first_name,
        lastName: user.investor_profile.last_name,
        panCard: user.investor_profile.pan_card,
        adhaarNumber: user.investor_profile.adhaar_number,
        mobileNumber: user.investor_profile.mobile_number?.toString(),
        countryName: user.investor_profile.country_name,
        stateName: user.investor_profile.state_name,
        cityName: user.investor_profile.city_name,
        districtName: user.investor_profile.district_name,
        pinCode: user.investor_profile.pin_code,
        address: user.investor_profile.address,
        legalEntityName: user.investor_profile.legal_entity_name,
        consPanCard: user.investor_profile.cons_pan_card,
        consFirstName: user.investor_profile.cons_first_name,
        consLastName: user.investor_profile.cons_last_name,
        consMobileNumber: user.investor_profile.cons_mobile_number,
        consEmail: user.investor_profile.cons_email,
        consCountryName: user.investor_profile.cons_country_name,
        consStateName: user.investor_profile.cons_state_name,
      };
    }
    if (user.user_type === 'DEPARTMENT' && user.department_user) {
      return {
        id: user.department_user.id.toString(),
        fullName: user.department_user.full_name,
        email: user.department_user.email,
        mobile: user.department_user.mobile,
        deptId: user.department_user.dept_id,
        districtId: user.department_user.district_id,
        officeId: user.department_user.office_id,
      };
    }
    return null;
  }

  private async createInvestorProfileIfMissing(
    userId: bigint,
    dto: RegisterDto,
    registrationContext: RegistrationContext,
  ) {
    const existing = await this.prisma.investor_profiles.findUnique({
      where: { user_id: userId },
    });
    if (existing) return;
    await this.prisma.investor_profiles.create({
      data: {
        user_id: userId,
        uid: generateIuid(),
        first_name: dto.firstName,
        last_name: dto.lastName,
        country_name: dto.country || '',
        state_name: dto.state || '',
        city_name: '',
        district_name: dto.district || '',
        pin_code: dto.pinCode || '',
        address: dto.address || '',
        mobile_number: dto.mobile ? BigInt(dto.mobile) : BigInt(0),
        pan_card: dto.pan || null,
        legal_entity_name: dto.legalEntityName || null,
        cons_pan_card: dto.cons_pan || null,
        cons_first_name: dto.cons_fullName
          ? dto.cons_fullName.split(' ')[0]
          : null,
        cons_last_name: dto.cons_fullName
          ? dto.cons_fullName.split(' ').slice(1).join(' ') || '.'
          : null,
        cons_mobile_number: dto.cons_mobile || null,
        cons_email: dto.cons_email || null,
        cons_country_name: dto.cons_country || null,
        cons_state_name: dto.cons_state || null,
        project_id: registrationContext.projectId
          ? String(registrationContext.projectId)
          : null,
      },
    });
  }

  private async createDepartmentUserIfMissing(
    userId: bigint,
    dto: RegisterDto,
  ) {
    const existing = await this.prisma.department_users.findUnique({
      where: { user_id: userId },
    });
    if (existing) return;

    await this.prisma.department_users.create({
      data: {
        user_id: userId,
        full_name: `${dto.firstName} ${dto.lastName}`.trim(),
        email: dto.email,
        mobile: dto.mobile || null,
        dept_id: 1,
        district_id: null,
        tahsil_id: 0,
        circle_id: null,
        block_id: 0,
        office_id: 0,
        division_id: 0,
        status: 1,
      },
    });
  }

  private validateDepartmentRegistrationData(dto: RegisterDto) {
    const fullName = `${dto.firstName} ${dto.lastName}`.trim();

    if (fullName.length > 60) {
      throw new BadRequestException(
        'ULB full name must be 60 characters or fewer.',
      );
    }

    if (dto.email.length > 128) {
      throw new BadRequestException(
        'ULB email must be 128 characters or fewer.',
      );
    }

    if ((dto.mobile?.length ?? 0) > 16) {
      throw new BadRequestException(
        'ULB mobile number must be 16 characters or fewer.',
      );
    }
  }

  private validateCommonRegistrationData(dto: RegisterDto) {
    const fullName = `${dto.firstName} ${dto.lastName === '.' ? '' : dto.lastName}`.trim();

    if (!fullName) {
      throw new BadRequestException('Full name is required.');
    }

    if (fullName.length > 60) {
      throw new BadRequestException(
        'Full name must be 60 characters or fewer.',
      );
    }

    if (dto.email.length > 128) {
      throw new BadRequestException(
        'Email must be 128 characters or fewer.',
      );
    }

    if (dto.mobile && !/^\d{10}$/.test(dto.mobile.trim())) {
      throw new BadRequestException(
        'Mobile number must be exactly 10 digits.',
      );
    }

    if ((dto.address?.trim().length ?? 0) > 255) {
      throw new BadRequestException(
        'Address must be 255 characters or fewer.',
      );
    }
  }

  private async logUserEvent(
    userId: bigint | null,
    email: string | null,
    logType: UserLogType,
    description?: string,
    userType: user_type = 'INVESTOR',
  ) {
    await this.prisma.user_logs.create({
      data: {
        user_id: userId ?? undefined,
        user_type: userType,
        email: email ?? undefined,
        log_type: logType,
        description: description ?? null,
        ip_address: null,
        user_agent: null,
        session_id: null,
        token_id: null,
        metadata: undefined,
      },
    });
  }

  async getRoles() {
    return this.prisma.roles.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  private async resolveRegistrationRoleId(dto: RegisterDto) {
    const stakeholderType = dto.stakeholderType?.toLowerCase();
    const autoCreateRoleName =
      stakeholderType === 'bwg'
        ? 'BWG'
        : stakeholderType === 'ulb'
          ? 'ULB'
          : null;

    if (autoCreateRoleName) {
      const existingRole = await this.prisma.roles.findFirst({
        where: {
          name: {
            equals: autoCreateRoleName,
            mode: 'insensitive',
          },
        },
      });

      if (existingRole) {
        return existingRole.id;
      }

      const createdRole = await this.prisma.roles.create({
        data: {
          name: autoCreateRoleName,
          description: `Created automatically for ${autoCreateRoleName} self-registration.`,
          is_system: false,
          is_active: true,
          level: 0,
        },
      });

      return createdRole.id;
    }

    return dto.roleId;
  }

  private resolveRegistrationUserType(dto: RegisterDto): user_type {
    if (dto.stakeholderType?.toLowerCase() === 'ulb') {
      return 'DEPARTMENT';
    }

    return 'INVESTOR';
  }

  private resolveRegistrationContext(dto: RegisterDto): RegistrationContext {
    if (dto.tenant?.toLowerCase() === 'nmc') {
      return {
        tenantId: 5,
        projectId: 5,
      };
    }

    return {
      tenantId: null,
      projectId: null,
    };
  }

  private isEmailVerificationRequired(): boolean {
    const rawValue = process.env.AUTH_REQUIRE_EMAIL_VERIFICATION
      ?.trim()
      .toLowerCase();

    return rawValue === '1' || rawValue === 'true' || rawValue === 'yes';
  }

  private getInitialEmailVerificationStatus(): number {
    return this.isEmailVerificationRequired() ? 0 : 1;
  }

  private async createEmailVerificationToken(userId: bigint): Promise<string> {
    const token = uuidv4();
    await this.prisma.user_tokens.create({
      data: {
        user_id: userId,
        token_hash: token,
        token_type: 'EMAIL_VERIFICATION',
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return token;
  }

  private async dispatchActivationLink(
    user: { id: bigint; email: string | null; user_type: user_type },
    reason: VerificationDispatchReason,
  ): Promise<{ verificationUrl?: string }> {
    if (!this.isEmailVerificationRequired() || !user.email) {
      return {};
    }

    const token = await this.createEmailVerificationToken(user.id);
    const mailResult = await this.mailService.sendActivationEmail(
      user.email,
      token,
    );

    await this.logUserEvent(
      user.id,
      user.email,
      'EMAIL_VERIFICATION_SENT',
      mailResult.delivered
        ? reason === 'resend'
          ? 'Activation email resent'
          : 'Activation email sent'
        : 'Activation email preview generated',
      user.user_type,
    );

    return mailResult.previewUrl
      ? { verificationUrl: mailResult.previewUrl }
      : {};
  }

  private async getResourcesForRole(
    roleId: number,
  ): Promise<{ code: string; path: string }[]> {
    // ✅ use the parameter and the `roleResource` delegate
    const roleResources = await this.prisma.roleResource.findMany({
      where: { role_id: roleId },
      include: { resource: true },
    });

    return roleResources.map((rr) => ({
      code: rr.resource.code,
      path: rr.resource.path,
    }));
  }

  async verifyEmail(token: string) {
    const userToken = await this.prisma.user_tokens.findUnique({
      where: { token_hash: token },
      include: {
        user: {
          select: authUserSelect,
        },
      },
    });

    if (!userToken || userToken.used_at || userToken.expires_at < new Date()) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (userToken.token_type !== 'EMAIL_VERIFICATION') {
      throw new UnauthorizedException('Invalid token type');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { id: userToken.user_id },
        data: { is_email_verified: 1 },
        select: { id: true },
      });

      await tx.user_tokens.update({
        where: { id: userToken.id },
        data: { used_at: new Date() },
      });
    });

    await this.logUserEvent(
      userToken.user_id,
      userToken.user?.email || null,
      'EMAIL_VERIFIED',
      'Email verified successfully',
    );

    const user = userToken.user;
    if (!user) throw new UnauthorizedException('User not found');

    const resources = user.role_id
      ? await this.getResourcesForRole(user.role_id)
      : [];

    return {
      success: true,
      message: 'Email verified successfully',
      data: {
        accessToken: this.generateToken(user),
        user: this.mapUserResponse(user),
        profile: this.mapProfile(user),
        resources,
      },
    };
  }

  async resendVerificationEmail(email: string) {
    const user = await this.prisma.users.findFirst({
      where: { email, deleted_at: null },
      select: userBaseSelect,
    });

    if (!user) throw new UnauthorizedException('User not found');
    if (user.is_email_verified === 1) {
      throw new ConflictException('Email already verified');
    }
    if (!this.isEmailVerificationRequired()) {
      throw new ConflictException(
        'Email activation is currently disabled. New registrations are activated automatically.',
      );
    }
    const activationDispatch = await this.dispatchActivationLink(user, 'resend');

    return {
      success: true,
      message: 'Activation link sent',
      ...activationDispatch,
    };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.users.findFirst({
      where: { email, deleted_at: null },
      select: userBaseSelect,
    });

    if (!user) {
      // Don’t reveal if user exists
      return {
        success: true,
        message:
          'If your email is registered, you will receive a password reset link.',
      };
    }

    const token = uuidv4();
    await this.prisma.user_tokens.create({
      data: {
        user_id: user.id,
        token_hash: token,
        token_type: 'PASSWORD_RESET',
        expires_at: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    let resetUrl: string | undefined;

    if (user.email) {
      const mailResult = await this.mailService.sendPasswordResetEmail(user.email, token);
      resetUrl = mailResult.previewUrl;
      await this.logUserEvent(
        user.id,
        user.email,
        'PASSWORD_RESET_REQUESTED',
        mailResult.delivered
          ? 'Password reset requested'
          : 'Password reset preview generated',
        user.user_type,
      );
    }

    return {
      success: true,
      message:
        'If your email is registered, you will receive a password reset link.',
      ...(resetUrl ? { resetUrl } : {}),
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const userToken = await this.prisma.user_tokens.findUnique({
      where: { token_hash: token },
      include: {
        user: {
          select: userBaseSelect,
        },
      },
    });

    if (!userToken || userToken.used_at || userToken.expires_at < new Date()) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (userToken.token_type !== 'PASSWORD_RESET') {
      throw new UnauthorizedException('Invalid token type');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { id: userToken.user_id },
        data: { password_hash: passwordHash },
        select: { id: true },
      });

      await tx.user_tokens.update({
        where: { id: userToken.id },
        data: { used_at: new Date() },
      });
    });

    await this.logUserEvent(
      userToken.user_id,
      userToken.user?.email || null,
      'PASSWORD_RESET_COMPLETED',
      'Password reset successfully',
    );

    return { success: true, message: 'Password reset successfully' };
  }

  async checkRegistrationStatus(email?: string, pan?: string, mobile?: string) {
    const result: any = {};

    try {
      if (email) {
        const user = await this.prisma.users.findFirst({
          where: { email, deleted_at: null },
          select: userBaseSelect,
        });

        if (user) {
          if (user.is_email_verified === 0) {
            result.email = {
              status: 'EMAIL_EXISTS_UNVERIFIED',
              message: 'Email exists but not verified',
            };
          } else {
            result.email = {
              status: 'EMAIL_EXISTS',
              message: 'Email already registered',
            };
          }
        } else {
          result.email = { status: 'AVAILABLE', message: 'Available' };
        }
      }

      if (pan) {
        const investor = await this.prisma.investor_profiles.findFirst({
          where: {
            pan_card: pan,
            user: { deleted_at: null },
          },
        });

        if (investor) {
          result.pan = { status: 'PAN_EXISTS', message: 'PAN already registered' };
        } else {
          result.pan = { status: 'AVAILABLE', message: 'Available' };
        }
      }

      if (mobile?.trim()) {
        const existingMobileUser = await this.findExistingUserByMobile(mobile);

        if (existingMobileUser) {
          result.mobile = {
            status: 'MOBILE_EXISTS',
            message: 'Mobile already registered',
          };
        } else {
          result.mobile = { status: 'AVAILABLE', message: 'Available' };
        }
      }

      return result;
    } catch (error) {
      if (this.isDatabaseUnavailableError(error)) {
        return this.buildRegistrationCheckUnavailableResult({
          email,
          pan,
          mobile,
        });
      }

      throw error;
    }
  }

  private normalizeMobile(mobile?: string | null): string {
    return (mobile || '').trim();
  }

  private toMobileDigits(mobile?: string | null): string {
    return this.normalizeMobile(mobile).replace(/\D/g, '');
  }

  private async findExistingUserByMobile(mobile?: string | null) {
    const normalizedMobile = this.normalizeMobile(mobile);
    if (!normalizedMobile) {
      return null;
    }

    const mobileDigits = this.toMobileDigits(normalizedMobile);

    const investor = mobileDigits
      ? await this.prisma.investor_profiles.findFirst({
          where: {
            mobile_number: BigInt(mobileDigits),
            user: { deleted_at: null },
          },
          select: {
            user_id: true,
            user: {
              select: {
                id: true,
                email: true,
                is_email_verified: true,
              },
            },
          },
        })
      : null;

    if (investor?.user) {
      return investor.user;
    }

    const departmentUser = await this.prisma.department_users.findFirst({
      where: {
        user: { deleted_at: null },
        OR: [
          { mobile: normalizedMobile },
          ...(mobileDigits && mobileDigits !== normalizedMobile
            ? [{ mobile: mobileDigits }]
            : []),
        ],
      },
      select: {
        user: {
          select: {
            id: true,
            email: true,
            is_email_verified: true,
          },
        },
      },
    });

    return departmentUser?.user ?? null;
  }

  private isDatabaseUnavailableError(error: unknown): boolean {
    return (
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P1001') ||
      error instanceof Prisma.PrismaClientInitializationError
    );
  }

  private buildRegistrationCheckUnavailableResult({
    email,
    pan,
    mobile,
  }: {
    email?: string;
    pan?: string;
    mobile?: string;
  }) {
    const unavailable = {
      status: 'UNAVAILABLE',
      message: 'Availability check is temporarily unavailable. You can still continue filling the form.',
    };

    return {
      ...(email ? { email: unavailable } : {}),
      ...(pan ? { pan: unavailable } : {}),
      ...(mobile?.trim() ? { mobile: unavailable } : {}),
    };
  }

  async getUserById(userId: bigint) {
  const user = await this.prisma.users.findUnique({
    where: { id: userId },
    select: authUserSelect,
  });

  if (!user || user.deleted_at) {
    throw new UnauthorizedException('User not found');
  }

  const resources = user.role_id
    ? await this.getResourcesForRole(user.role_id)
    : [];

  return {
    user: this.mapUserResponse(user),
    profile: this.mapProfile(user),
    resources,
  };
}

}
