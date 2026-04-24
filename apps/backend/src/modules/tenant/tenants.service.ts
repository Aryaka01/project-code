import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PrismaClient } from '@prisma/client';
import { generateTenantId } from './id-generator.utility';

// Version-proof types derived from client methods
type TenantCreateData = Parameters<
  PrismaClient['tenant']['create']
>[0] extends { data: infer D }
  ? D
  : never;
type TenantUpdateData = Parameters<
  PrismaClient['tenant']['update']
>[0] extends { data: infer D }
  ? D
  : never;

@Injectable()
export class TenantsService {
  constructor(private prisma: PrismaService) {}

  private normalizeTenantName(rawName: string | null | undefined) {
    return String(rawName || '').trim();
  }

  private async ensureUniqueTenantName(rawName: string | null | undefined, excludeId?: number) {
    const normalizedName = this.normalizeTenantName(rawName);

    if (!normalizedName) {
      return normalizedName;
    }

    const existing = await this.prisma.tenant.findFirst({
      where: {
        name: { equals: normalizedName, mode: 'insensitive' },
      },
      select: { id: true, name: true },
    });

    if (existing && existing.id !== excludeId) {
      throw new ConflictException('Tenant name already exists');
    }

    return normalizedName;
  }

  private async resolveUniqueSlug(rawSlug: string | null | undefined, excludeId?: number) {
    const baseSlug = String(rawSlug || '')
      .trim()
      .toLowerCase();

    if (!baseSlug) {
      return '';
    }

    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await this.prisma.tenant.findUnique({
        where: { slug },
        select: { id: true },
      });

      if (!existing || existing.id === excludeId) {
        return slug;
      }

      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }
  }

  async create(data: TenantCreateData) {
    // Get the max ID to calculate the next ID
    const maxTenant = await this.prisma.tenant.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });

    const nextId = (maxTenant?.id ?? 0) + 1;
    const tenantId = generateTenantId(nextId);
    const normalizedName = await this.ensureUniqueTenantName(data.name);
    const slug = await this.resolveUniqueSlug(data.slug);

    // Create tenant with the ID already set
    return this.prisma.tenant.create({
      data: {
        ...data,
        name: normalizedName,
        slug,
        tenant_ID: tenantId,
      },
    });
  }

  async findAll() {
    return this.prisma.tenant.findMany();
  }

  async findOne(id: number) {
    return this.prisma.tenant.findUnique({ where: { id } });
  }

  async update(id: number, data: TenantUpdateData) {
    const updateData: TenantUpdateData = { ...data };

    if (typeof data.name === 'string') {
      updateData.name = await this.ensureUniqueTenantName(data.name, id);
    }

    if (typeof data.slug === 'string') {
      updateData.slug = await this.resolveUniqueSlug(data.slug, id);
    }

    return this.prisma.tenant.update({ where: { id }, data: updateData });
  }

  async remove(id: number) {
    return this.prisma.tenant.delete({ where: { id } });
  }

  async getThemes(id: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      throw new Error(`Tenant with id ${id} not found`);
    }
    return tenant.availableThemes || [];
  }
}
