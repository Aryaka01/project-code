import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMasterDefinitionDto, UpdateMasterDefinitionDto } from './dto/master-definition.dto';

@Injectable()
export class MasterDefinitionService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    search?: string,
    isActive?: boolean,
    filters?: { tenantId?: number; projectId?: number; departmentId?: number; subDepartmentId?: number },
  ) {
    const where: any = {};
    if (isActive !== undefined) where.is_active = isActive;
    if (filters?.tenantId) where.tenant_id = filters.tenantId;
    if (filters?.projectId) where.project_id = filters.projectId;
    if (filters?.departmentId) where.department_id = filters.departmentId;
    if (filters?.subDepartmentId) where.sub_department_id = filters.subDepartmentId;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { abbr: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.masterDefinition.findMany({
      where,
      include: {
        _count: { select: { data: true, children: true } },
        parent: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ order: 'asc' }, { parent_code: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: number) {
    const row = await this.prisma.masterDefinition.findUnique({
      where: { id },
      include: {
        _count: { select: { data: true, children: true } },
        parent: { select: { id: true, name: true, code: true } },
        children: { select: { id: true, name: true, code: true, is_active: true } },
      },
    });
    if (!row) throw new NotFoundException(`Master definition #${id} not found`);
    return row;
  }

  async findByCode(code: string) {
    const row = await this.prisma.masterDefinition.findUnique({
      where: { code: code.toUpperCase() },
      include: { _count: { select: { data: true } } },
    });
    if (!row) throw new NotFoundException(`Master "${code}" not found`);
    return row;
  }

  // Generate: M_COUNTRY_001 format
  private toNamePart(name: string): string {
    return name.toUpperCase().trim().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }

  private async generateDefinitionCode(name: string): Promise<string> {
    const namePart = this.toNamePart(name);
    const prefix = `M_${namePart}_`;
    const count = await this.prisma.masterDefinition.count({
      where: { code: { startsWith: prefix } },
    });
    const seq = String(count + 1).padStart(3, '0');
    return `${prefix}${seq}`;
  }

  async create(dto: CreateMasterDefinitionDto, userId?: bigint) {
    if (!dto?.name) throw new BadRequestException('Name is required');
    const code = await this.generateDefinitionCode(dto.name);

    if (dto.parent_code) {
      const parent = await this.prisma.masterDefinition.findUnique({
        where: { code: dto.parent_code.toUpperCase() },
      });
      if (!parent) throw new NotFoundException(`Parent code "${dto.parent_code}" not found`);
    }

    return this.prisma.masterDefinition.create({
      data: {
        name: dto.name,
        abbr: dto.abbr ?? null,
        code,
        parent_code: dto.parent_code?.toUpperCase() ?? null,
        tenant_id: dto.tenant_id ?? null,
        project_id: dto.project_id ?? null,
        department_id: dto.department_id ?? null,
        sub_department_id: dto.sub_department_id ?? null,
        order: dto.order ?? 0,
        json_definition: dto.json_definition ?? null,
        is_active: dto.is_active ?? true,
        created_by: userId ?? null,
        updated_by: userId ?? null,
      },
    });
  }

  async update(id: number, dto: UpdateMasterDefinitionDto, userId?: bigint) {
    await this.findOne(id);

    if (dto.parent_code) {
      const parent = await this.prisma.masterDefinition.findUnique({
        where: { code: dto.parent_code.toUpperCase() },
      });
      if (!parent) throw new NotFoundException(`Parent code "${dto.parent_code}" not found`);
    }

    return this.prisma.masterDefinition.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.abbr !== undefined && { abbr: dto.abbr }),
        ...(dto.parent_code !== undefined && { parent_code: dto.parent_code?.toUpperCase() ?? null }),
        ...(dto.tenant_id !== undefined && { tenant_id: dto.tenant_id }),
        ...(dto.project_id !== undefined && { project_id: dto.project_id }),
        ...(dto.department_id !== undefined && { department_id: dto.department_id }),
        ...(dto.sub_department_id !== undefined && { sub_department_id: dto.sub_department_id }),
        ...(dto.order !== undefined && { order: dto.order }),
        ...(dto.json_definition !== undefined && { json_definition: dto.json_definition }),
        ...(dto.is_active !== undefined && { is_active: dto.is_active }),
        updated_by: userId ?? null,
      },
    });
  }

  async remove(id: number) {
    const row = await this.findOne(id);
    if (row._count.data > 0) {
      throw new ConflictException(`Cannot delete — ${row._count.data} data records exist. Delete data first.`);
    }
    if (row._count.children > 0) {
      throw new ConflictException(`Cannot delete — ${row._count.children} child masters exist.`);
    }
    return this.prisma.masterDefinition.delete({ where: { id } });
  }

  async toggleActive(id: number) {
    const row = await this.findOne(id);
    return this.prisma.masterDefinition.update({
      where: { id },
      data: { is_active: !row.is_active },
    });
  }
}
