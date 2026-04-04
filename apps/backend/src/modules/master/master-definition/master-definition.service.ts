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
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.masterDefinition.findMany({
      where,
      include: {
        _count: { select: { data: true } },
      },
      orderBy: [{ display_order: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: number) {
    const row = await this.prisma.masterDefinition.findUnique({
      where: { id },
      include: {
        _count: { select: { data: true } },
        columns: true,
        data: { take: 10 },
      },
    });
    if (!row) throw new NotFoundException(`Master definition #${id} not found`);
    return row;
  }

  async findByCode(code: string) {
    const row = await this.prisma.masterDefinition.findFirst({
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

    return this.prisma.masterDefinition.create({
      data: {
        name: dto.name,
        code,
        description: dto.description ?? null,
        icon: dto.icon ?? null,
        tenant_id: dto.tenant_id ?? null,
        is_active: dto.is_active ?? true,
        is_system: false,
        allow_import: true,
        display_order: dto.display_order ?? 0,
        created_by: userId ?? BigInt(0),
      },
    });
  }

  async update(id: number, dto: UpdateMasterDefinitionDto, userId?: bigint) {
    await this.findOne(id);

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.icon !== undefined) updateData.icon = dto.icon;
    if (dto.display_order !== undefined) updateData.display_order = dto.display_order;
    if (dto.is_active !== undefined) updateData.is_active = dto.is_active;

    return this.prisma.masterDefinition.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: number) {
    const row = await this.findOne(id);
    if (row._count?.data > 0) {
      throw new ConflictException(`Cannot delete — ${row._count.data} data records exist. Delete data first.`);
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
