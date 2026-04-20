import { Injectable } from '@nestjs/common';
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

  async create(data: TenantCreateData) {
    // Get the max ID to calculate the next ID
    const maxTenant = await this.prisma.tenant.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });

    const nextId = (maxTenant?.id ?? 0) + 1;
    const tenantId = generateTenantId(nextId);

    // Check if slug already exists and make it unique
    let slug = data.slug;
    let counter = 1;
    let slugExists = await this.prisma.tenant.findUnique({
      where: { slug },
    });

    while (slugExists) {
      slug = `${data.slug}-${counter}`;
      slugExists = await this.prisma.tenant.findUnique({
        where: { slug },
      });
      counter++;
    }

    // Create tenant with the ID already set
    return this.prisma.tenant.create({
      data: {
        ...data,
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
    return this.prisma.tenant.update({ where: { id }, data });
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
