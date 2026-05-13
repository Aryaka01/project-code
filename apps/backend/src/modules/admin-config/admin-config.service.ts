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

  async getServicesForRole(user: AuthUser, roleId: number) {
    const tenantId = this.assertTenantAdmin(user);
    await this.assertRoleBelongsToTenant(roleId, tenantId);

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

    const serviceIds = configurations.reduce<string[]>((acc, config) => {
      try {
        const configData: unknown =
          typeof config.configuration === 'string'
            ? JSON.parse(config.configuration)
            : config.configuration;

        if (
          config.serviceId &&
          this.containsRoleId(configData, roleId) &&
          !acc.includes(config.serviceId)
        ) {
          acc.push(config.serviceId);
        }
      } catch {
        return acc;
      }

      return acc;
    }, []);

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

    return fields.map((field) => ({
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
  ): Promise<{
    fieldPreferences: NormalizedFieldPreference[];
    staticPreferences: StaticPreferenceKey[] | null;
  }> {
    const tenantId = this.assertTenantAdmin(user);

    if (!serviceId) {
      throw new BadRequestException('Service is required');
    }

    await this.assertRoleBelongsToTenant(roleId, tenantId);

    const preference = await this.prisma.userPreference.findFirst({
      where: {
        tenantId,
        roleId,
        serviceId,
      },
      orderBy: { updatedAt: 'desc' },
      select: { fieldPreferences: true, staticPreferences: true },
    });

    return {
      fieldPreferences: this.normalizeFieldPreferences(preference?.fieldPreferences),
      staticPreferences: this.normalizeStaticPreferences(
        preference?.staticPreferences,
      ),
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

    if (fields.length === 0 && staticPreferences === null) {
      throw new BadRequestException(
        'Add at least one field preference or static dashboard preference',
      );
    }

    await this.assertRoleBelongsToTenant(dto.roleId, tenantId);

    const users = await this.prisma.users.findMany({
      where: {
        tenant_id: tenantId,
        role_id: dto.roleId,
        is_active: true,
        deleted_at: null,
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

    await this.prisma.$transaction(
      users.map((selectedUser) =>
        this.prisma.userPreference.upsert({
          where: {
            userId_serviceId: {
              userId: selectedUser.id,
              serviceId: dto.serviceId,
            },
          },
          update: {
            tenantId,
            roleId: dto.roleId,
            fieldPreferences,
            ...(dto.staticPreferences !== undefined
              ? { staticPreferences: staticPreferencesInput }
              : {}),
          },
          create: {
            userId: selectedUser.id,
            tenantId,
            roleId: dto.roleId,
            serviceId: dto.serviceId,
            fieldPreferences,
            staticPreferences: staticPreferencesInput,
          },
        }),
      ),
    );

    return {
      saved: true,
      userCount: users.length,
      preferenceCount: users.length,
      fieldCount: fields.length,
      staticPreferences,
      preferences: this.normalizeFieldPreferences(fieldPreferences),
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
