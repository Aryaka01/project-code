import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMasterDefinitionDto } from './dto/create-master-definition.dto';
import { UpdateMasterDefinitionDto } from './dto/update-master-definition.dto';

@Injectable()
export class MasterDefinitionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMasterDefinitionDto, userId: bigint) {
    const code = dto.code.toUpperCase();

    const existing = await this.prisma.masterDefinition.findFirst({
      where: { code, tenant_id: dto.tenant_id ?? null },
    });
    if (existing) {
      throw new ConflictException(`Master with code "${code}" already exists for this tenant`);
    }

    return this.prisma.masterDefinition.create({
      data: {
        ...dto,
        code,
        created_by: userId,
      },
    });
  }

  async findAll(tenantId?: number) {
    return this.prisma.masterDefinition.findMany({
      where: tenantId
        ? { OR: [{ tenant_id: tenantId }, { tenant_id: null }] }
        : undefined,
      include: {
        _count: { select: { columns: true, data: true } },
      },
      orderBy: [{ display_order: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: number) {
    const master = await this.prisma.masterDefinition.findUnique({
      where: { id },
      include: {
        columns: { orderBy: { display_order: 'asc' } },
        _count: { select: { data: true } },
      },
    });
    if (!master) throw new NotFoundException(`Master definition #${id} not found`);
    return master;
  }

  async findByCode(code: string, tenantId?: number) {
    const master = await this.prisma.masterDefinition.findFirst({
      where: {
        code: code.toUpperCase(),
        OR: tenantId
          ? [{ tenant_id: tenantId }, { tenant_id: null }]
          : [{ tenant_id: null }],
      },
      include: {
        columns: { orderBy: { display_order: 'asc' } },
      },
    });
    if (!master) throw new NotFoundException(`Master with code "${code}" not found`);
    return master;
  }

  async update(id: number, dto: UpdateMasterDefinitionDto) {
    const master = await this.prisma.masterDefinition.findUnique({ where: { id } });
    if (!master) throw new NotFoundException(`Master definition #${id} not found`);

    if (dto.code) dto.code = dto.code.toUpperCase();

    return this.prisma.masterDefinition.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    const master = await this.prisma.masterDefinition.findUnique({ where: { id } });
    if (!master) throw new NotFoundException(`Master definition #${id} not found`);

    if (master.is_system) {
      throw new ConflictException(`System master "${master.name}" cannot be deleted`);
    }

    return this.prisma.masterDefinition.delete({ where: { id } });
  }

  async toggleActive(id: number) {
    const master = await this.prisma.masterDefinition.findUnique({ where: { id } });
    if (!master) throw new NotFoundException(`Master definition #${id} not found`);
    return this.prisma.masterDefinition.update({
      where: { id },
      data: { is_active: !master.is_active },
    });
  }
}
