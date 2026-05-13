import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SaveUserPreferencesDto } from './dto/save-user-preferences.dto';

export type AuthUser = {
  id?: bigint | number | string;
  roleName?: string;
  tenant_id?: number | null;
};

type NormalizedFieldPreference = {
  fieldCode: string;
  originalLabel: string;
  customLabel: string;
};

type UserPreferenceSummary = {
  userId: string;
  email: string;
  fieldPreferences: NormalizedFieldPreference[];
  staticPreferences: StaticPreferenceKey[] | null;
};

const STATIC_PREFERENCE_KEYS = [
  'applicationId',
  'locality',
  'currentStatus',
  'currentRole',
  'ulbOfficial',
  'serviceLevelGuarantee',
  'action',
] as const;

type StaticPreferenceKey = (typeof STATIC_PREFERENCE_KEYS)[number];

@Injectable()
export class AdminConfigService {
  constructor(private readonly prisma: PrismaService) {}

  private assertTenantAdmin(user: AuthUser) {
    if (String(user?.roleName || '').toUpperCase() !== 'TENANT_ADMIN') {
      throw new ForbiddenException('Only tenant admins can access config');
    }

    const tenantId = Number(user?.tenant_id || 0);
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }

    return tenantId;
  }

  async getTenantRoles(user: AuthUser) {
    const tenantId = this.assertTenantAdmin(user);

    return this.prisma.roles.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
      },
    });
  }

  async getServicesForTenant(user: AuthUser) {
    const tenantId = this.assertTenantAdmin(user);

    const configurations = await this.prisma.workflowConfiguration.findMany({
      where: {
        tenantId,
        status: 'PUBLISHED',
      },
      select: {
        serviceId: true,
        configuration: true,
      },
    });

    const serviceIds = Array.from(
      new Set(
        configurations
          .map((config) => config.serviceId?.trim())
          .filter((serviceId): serviceId is string => Boolean(serviceId)),
      ),
    );

    if (serviceIds.length === 0) {
      return [];
    }

    const services = await this.prisma.service.findMany({
      where: {
        service_id: { in: serviceIds },
      },
      orderBy: { service_name: 'asc' },
      select: {
        id: true,
        service_id: true,
        service_name: true,
      },
    });

    return services.map((service) => ({
      id: service.id,
      serviceId: service.service_id,
      serviceName: service.service_name || service.service_id,
    }));
  }

  async getRolesForService(user: AuthUser, serviceId: string) {
    const tenantId = this.assertTenantAdmin(user);
    const trimmedServiceId = serviceId.trim();

    if (!trimmedServiceId) {
      throw new BadRequestException('Service is required');
    }

    const configurations = await this.prisma.workflowConfiguration.findMany({
      where: {
        tenantId,
        serviceId: trimmedServiceId,
        status: 'PUBLISHED',
      },
      select: {
        configuration: true,
      },
    });

    const roleIds = Array.from(
      new Set(
        configurations.flatMap((config) => {
          try {
            const configData: unknown =
              typeof config.configuration === 'string'
                ? JSON.parse(config.configuration)
                : config.configuration;

            return this.extractRoleIds(configData);
          } catch {
            return [];
          }
        }),
      ),
    );

    if (roleIds.length === 0) {
      return [];
    }

    return this.prisma.roles.findMany({
      where: {
        id: { in: roleIds },
        tenant_id: tenantId,
        is_active: true,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
      },
    });
  }

  async getUsersForRole(user: AuthUser, roleId: number) {
    const tenantId = this.assertTenantAdmin(user);
    await this.assertRoleBelongsToTenant(roleId, tenantId);

    const users = await this.prisma.users.findMany({
      where: {
        tenant_id: tenantId,
        role_id: roleId,
        is_active: true,
        deleted_at: null,
      },
      orderBy: { email: 'asc' },
      select: {
        id: true,
        email: true,
      },
    });

    return users.map((selectedUser) => ({
      id: selectedUser.id.toString(),
      email: selectedUser.email || '',
    }));
  }

  async getFieldsForService(user: AuthUser, serviceId: string, formId = 1) {
    this.assertTenantAdmin(user);

    if (!serviceId) {
      throw new BadRequestException('Service is required');
    }

    const fields = await this.prisma.formBuilderField.findMany({
      where: {
        service_id: serviceId,
        form_id: formId,
        is_active: 'Y',
      },
      include: {
        formField: true,
        optionConfig: true,
      },
      orderBy: [
        { page_id: 'asc' },
        { category_id: 'asc' },
        { preference: 'asc' },
      ],
    });

    return fields
      .filter((field) => field.input_type?.trim().toLowerCase() !== 'file')
      .map((field) => ({
        id: field.id,
        fieldLabel: field.custom_label || field.formField?.name || '',
        fieldCode: field.formField?.formCheckId || '',
        inputType: field.input_type,
        isRequired: field.is_required,
        pageId: field.page_id,
        categoryId: field.category_id,
      }));
  }

  async getPreferencesForRoleService(
    user: AuthUser,
    roleId: number,
    serviceId: string,
    userId?: string,
  ): Promise<{
    fieldPreferences: NormalizedFieldPreference[];
    staticPreferences: StaticPreferenceKey[] | null;
    userPreferences: UserPreferenceSummary[];
  }> {
    const tenantId = this.assertTenantAdmin(user);

    if (!serviceId) {
      throw new BadRequestException('Service is required');
    }

    await this.assertRoleBelongsToTenant(roleId, tenantId);
    const normalizedUserId = await this.resolveScopedUserId(
      tenantId,
      roleId,
      userId,
    );

    const scopedUsers = await this.prisma.users.findMany({
      where: {
        tenant_id: tenantId,
        role_id: roleId,
        is_active: true,
        deleted_at: null,
        ...(normalizedUserId ? { id: normalizedUserId } : {}),
      },
      orderBy: { email: 'asc' },
      select: {
        id: true,
        email: true,
        userPreferences: {
          where: {
            serviceId,
          },
          orderBy: { updatedAt: 'desc' },
          take: 1,
          select: {
            fieldPreferences: true,
            staticPreferences: true,
            updatedAt: true,
          },
        },
      },
    });

    const userPreferences = scopedUsers.map((scopedUser) => {
      const preference = scopedUser.userPreferences[0];

      return {
        userId: scopedUser.id.toString(),
        email: scopedUser.email || '',
        fieldPreferences: this.normalizeFieldPreferences(
          preference?.fieldPreferences,
        ),
        staticPreferences: this.normalizeStaticPreferences(
          preference?.staticPreferences,
        ),
      };
    });

    const latestPreference = userPreferences.find(
      (preference) =>
        preference.fieldPreferences.length > 0 ||
        preference.staticPreferences !== null,
    );

    return {
      fieldPreferences: latestPreference?.fieldPreferences || [],
      staticPreferences: latestPreference?.staticPreferences || null,
      userPreferences,
    };
  }

  async savePreferences(user: AuthUser, dto: SaveUserPreferencesDto) {
    const tenantId = this.assertTenantAdmin(user);

    if (!dto.roleId) {
      throw new BadRequestException('Role is required');
    }

    if (!dto.serviceId) {
      throw new BadRequestException('Service is required');
    }

    const fields = (dto.fields || []).filter(
      (field) =>
        field.fieldCode?.trim() &&
        field.originalLabel?.trim() &&
        field.customLabel?.trim(),
    );
    const staticPreferences = this.normalizeStaticPreferences(
      dto.staticPreferences,
    );
    const staticPreferencesInput =
      staticPreferences === null ? Prisma.JsonNull : staticPreferences;
    const normalizedUserPreferenceInputs = await Promise.all(
      (dto.userPreferences || []).map(async (preferenceGroup) => {
        const scopedUserIdForGroup = await this.resolveScopedUserId(
          tenantId,
          dto.roleId,
          preferenceGroup.userId,
        );

        const normalizedFields = (preferenceGroup.fields || [])
          .filter(
            (field) =>
              field.fieldCode?.trim() &&
              field.originalLabel?.trim() &&
              field.customLabel?.trim(),
          )
          .map((field) => ({
            fieldCode: field.fieldCode.trim(),
            originalFieldLabel: field.originalLabel.trim(),
            customDisplayLabel: field.customLabel.trim(),
          }));

        return scopedUserIdForGroup
          ? {
              userId: scopedUserIdForGroup,
              fieldPreferences: normalizedFields,
            }
          : null;
      }),
    );
    const validUserPreferenceInputs = normalizedUserPreferenceInputs.filter(
      (
        preferenceGroup,
      ): preferenceGroup is {
        userId: bigint;
        fieldPreferences: Array<{
          fieldCode: string;
          originalFieldLabel: string;
          customDisplayLabel: string;
        }>;
      } => preferenceGroup !== null,
    );

    if (fields.length === 0 && staticPreferences === null) {
      if (
        validUserPreferenceInputs.length === 0 ||
        validUserPreferenceInputs.every(
          (preferenceGroup) => preferenceGroup.fieldPreferences.length === 0,
        )
      ) {
        throw new BadRequestException(
          'Add at least one field preference or static dashboard preference',
        );
      }
    }

    await this.assertRoleBelongsToTenant(dto.roleId, tenantId);
    const scopedUserId = await this.resolveScopedUserId(
      tenantId,
      dto.roleId,
      dto.userId,
    );

    const users = await this.prisma.users.findMany({
      where: {
        ...(scopedUserId
          ? { id: scopedUserId }
          : {
              tenant_id: tenantId,
              role_id: dto.roleId,
              is_active: true,
              deleted_at: null,
            }),
      },
      select: { id: true },
    });

    if (users.length === 0) {
      throw new NotFoundException('No users found for the selected role');
    }

    const fieldPreferences = fields.map((field) => ({
      fieldCode: field.fieldCode.trim(),
      originalFieldLabel: field.originalLabel.trim(),
      customDisplayLabel: field.customLabel.trim(),
    }));

    const userPreferencesToPersist =
      validUserPreferenceInputs.length > 0
        ? validUserPreferenceInputs
        : users.map((selectedUser) => ({
            userId: selectedUser.id,
            fieldPreferences,
          }));

    await this.prisma.$transaction(
      userPreferencesToPersist.map((selectedUser) =>
        this.prisma.userPreference.upsert({
          where: {
            userId_serviceId: {
              userId: selectedUser.userId,
              serviceId: dto.serviceId,
            },
          },
          update: {
            tenantId,
            roleId: dto.roleId,
            fieldPreferences: selectedUser.fieldPreferences,
            ...(dto.staticPreferences !== undefined
              ? { staticPreferences: staticPreferencesInput }
              : {}),
          },
          create: {
            userId: selectedUser.userId,
            tenantId,
            roleId: dto.roleId,
            serviceId: dto.serviceId,
            fieldPreferences: selectedUser.fieldPreferences,
            staticPreferences: staticPreferencesInput,
          },
        }),
      ),
    );

    const updatedUsers = await this.prisma.users.findMany({
      where: {
        id: {
          in: userPreferencesToPersist.map(
            (selectedUser) => selectedUser.userId,
          ),
        },
      },
      orderBy: { email: 'asc' },
      select: {
        id: true,
        email: true,
        userPreferences: {
          where: {
            serviceId: dto.serviceId,
          },
          orderBy: { updatedAt: 'desc' },
          take: 1,
          select: {
            fieldPreferences: true,
            staticPreferences: true,
          },
        },
      },
    });

    return {
      saved: true,
      userCount: userPreferencesToPersist.length,
      preferenceCount: userPreferencesToPersist.length,
      fieldCount: fields.length,
      staticPreferences,
      preferences:
        validUserPreferenceInputs.length > 0
          ? this.normalizeFieldPreferences(
              validUserPreferenceInputs[0]?.fieldPreferences,
            )
          : this.normalizeFieldPreferences(fieldPreferences),
      userPreferences: updatedUsers.map((updatedUser) => ({
        userId: updatedUser.id.toString(),
        email: updatedUser.email || '',
        fieldPreferences: this.normalizeFieldPreferences(
          updatedUser.userPreferences[0]?.fieldPreferences,
        ),
        staticPreferences: this.normalizeStaticPreferences(
          updatedUser.userPreferences[0]?.staticPreferences,
        ),
      })),
    };
  }

  private async assertRoleBelongsToTenant(roleId: number, tenantId: number) {
    const role = await this.prisma.roles.findFirst({
      where: {
        id: roleId,
        tenant_id: tenantId,
        is_active: true,
      },
      select: { id: true },
    });

    if (!role) {
      throw new NotFoundException('Role not found for this tenant');
    }
  }

  private async resolveScopedUserId(
    tenantId: number,
    roleId: number,
    userId?: string,
  ) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      return null;
    }

    let userBigInt: bigint;
    try {
      userBigInt = BigInt(normalizedUserId);
    } catch {
      throw new BadRequestException('Invalid userId');
    }

    const selectedUser = await this.prisma.users.findFirst({
      where: {
        id: userBigInt,
        tenant_id: tenantId,
        role_id: roleId,
        is_active: true,
        deleted_at: null,
      },
      select: { id: true },
    });

    if (!selectedUser) {
      throw new NotFoundException(
        'Selected user was not found for the chosen role and tenant',
      );
    }

    return selectedUser.id;
  }

  private containsRoleId(value: unknown, roleId: number): boolean {
    if (Array.isArray(value)) {
      return value.some((item) => this.containsRoleId(item, roleId));
    }

    if (!value || typeof value !== 'object') {
      return false;
    }

    const record = value as Record<string, unknown>;

    if (Array.isArray(record.processes)) {
      return record.processes.some((process) => {
        if (!process || typeof process !== 'object') {
          return false;
        }

        return Number((process as Record<string, unknown>).roleId) === roleId;
      });
    }

    return Object.entries(record).some(([key, nestedValue]) => {
      if (key === 'roleId' && Number(nestedValue) === roleId) {
        return true;
      }

      return this.containsRoleId(nestedValue, roleId);
    });
  }

  private extractRoleIds(value: unknown): number[] {
    if (Array.isArray(value)) {
      return value.flatMap((item) => this.extractRoleIds(item));
    }

    if (!value || typeof value !== 'object') {
      return [];
    }

    const record = value as Record<string, unknown>;
    const roleIds: number[] = [];

    if (Array.isArray(record.processes)) {
      for (const process of record.processes) {
        if (!process || typeof process !== 'object') {
          continue;
        }

        const roleId = Number((process as Record<string, unknown>).roleId);
        if (Number.isInteger(roleId) && roleId > 0) {
          roleIds.push(roleId);
        }
      }
    }

    for (const [key, nestedValue] of Object.entries(record)) {
      if (key === 'roleId') {
        const roleId = Number(nestedValue);
        if (Number.isInteger(roleId) && roleId > 0) {
          roleIds.push(roleId);
        }
        continue;
      }

      if (nestedValue && typeof nestedValue === 'object') {
        roleIds.push(...this.extractRoleIds(nestedValue));
      }
    }

    return roleIds;
  }

  private normalizeFieldPreferences(
    value: unknown,
  ): NormalizedFieldPreference[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((item) => {
        if (!item || typeof item !== 'object') {
          return null;
        }

        const record = item as Record<string, unknown>;
        const fieldCode = this.getStringValue(record.fieldCode);
        const originalLabel =
          this.getStringValue(record.originalLabel) ||
          this.getStringValue(record.originalFieldLabel);
        const customLabel =
          this.getStringValue(record.customLabel) ||
          this.getStringValue(record.customDisplayLabel);

        if (!fieldCode || !originalLabel || !customLabel) {
          return null;
        }

        return {
          fieldCode,
          originalLabel,
          customLabel,
        };
      })
      .filter(
        (preference): preference is NormalizedFieldPreference =>
          preference !== null,
      );
  }

  private getStringValue(value: unknown) {
    return typeof value === 'string' || typeof value === 'number'
      ? String(value).trim()
      : '';
  }

  private normalizeStaticPreferences(
    value: unknown,
  ): StaticPreferenceKey[] | null {
    if (value === null || value === undefined) {
      return null;
    }

    if (!Array.isArray(value)) {
      return [];
    }

    const allowed = new Set<string>(STATIC_PREFERENCE_KEYS);

    return Array.from(
      new Set(
        value
          .map((item) => this.getStringValue(item))
          .filter((item): item is StaticPreferenceKey => allowed.has(item)),
      ),
    );
  }
}
