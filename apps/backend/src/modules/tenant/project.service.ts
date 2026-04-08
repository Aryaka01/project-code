import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PrismaClient } from '@prisma/client';
import { generateProjectId } from './id-generator.utility';

// Version-proof types derived from client methods
type TenantProjectCreateData = Parameters<PrismaClient['tenantProject']['create']>[0] extends { data: infer D } ? D : never;
type TenantProjectUpdateData = Parameters<PrismaClient['tenantProject']['update']>[0] extends { data: infer D } ? D : never;

@Injectable()
export class ProjectService {
  constructor(private prisma: PrismaService) { }

  async create(data: TenantProjectCreateData) {
    // Get the max ID to calculate the next ID
    const maxProject = await this.prisma.tenantProject.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });

    const nextId = (maxProject?.id ?? 0) + 1;
    const projectId = generateProjectId(nextId);

    // Create project with the ID already set
    return this.prisma.tenantProject.create({
      data: {
        ...data,
        project_ID: projectId,
      },
      include: { tenant: true },
    });
  }

  async findAll(filters?: { tenant_id?: number }) {
    const where: any = {};
    if (filters?.tenant_id !== undefined) {
      where.tenant_id = filters.tenant_id;
    }
    
    try {
      const projects = await this.prisma.tenantProject.findMany({ 
        where, 
        include: { tenant: true },
        orderBy: { id: 'asc' },
      });
      
      // Ensure we always return an array
      const result = Array.isArray(projects) ? projects : [];
      console.log(`[ProjectService] Query for tenant_id=${filters?.tenant_id}: Found ${result.length} projects`);
      return result;
    } catch (error) {
      console.error(`[ProjectService] Error querying projects:`, error);
      return [];
    }
  }

  async findOne(id: number) {
    return this.prisma.tenantProject.findUnique({ where: { id }, include: { tenant: true } });
  }

  async update(id: number, data: TenantProjectUpdateData) {
    return this.prisma.tenantProject.update({ where: { id }, data, include: { tenant: true } });
  }

  async remove(id: number) {
    return this.prisma.tenantProject.delete({ where: { id } });
  }
}
