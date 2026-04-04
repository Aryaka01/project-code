import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMasterDataDto, UpdateMasterDataDto } from './dto/master-data.dto';

@Injectable()
export class MasterDataService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    masterDefinitionId: number,
    options: { search?: string; page?: number; limit?: number; isActive?: boolean } = {},
  ) {
    const { search, page = 1, limit = 25, isActive } = options;
    const where: any = { master_definition_id: masterDefinitionId };
    if (isActive !== undefined) where.is_active = isActive;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { abbr: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.masterData.count({ where }),
      this.prisma.masterData.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: 'asc' },
      }),
    ]);

    return { total, page, limit, data };
  }

  async findOne(id: bigint) {
    const row = await this.prisma.masterData.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Master data #${id} not found`);
    return row;
  }

  // code = master definition's code (same for all records of that type)
  private async getDefinitionCode(masterDefinitionId: number): Promise<string> {
    const def = await this.prisma.masterDefinition.findUnique({ where: { id: masterDefinitionId } });
    if (!def) throw new NotFoundException(`Master definition #${masterDefinitionId} not found`);
    return def.code;
  }

  async create(dto: CreateMasterDataDto, userId?: bigint) {
    const def = await this.prisma.masterDefinition.findUnique({
      where: { id: dto.master_definition_id },
    });
    if (!def) throw new NotFoundException(`Master definition #${dto.master_definition_id} not found`);

    const code = await this.getDefinitionCode(dto.master_definition_id);

    return this.prisma.masterData.create({
      data: {
        code,
        name: dto.name,
        abbr: dto.abbr ?? null,
        master_definition_id: dto.master_definition_id,
        json_definition: dto.json_definition ?? null,
        is_active: dto.is_active ?? true,
        created_by: userId ?? null,
        updated_by: userId ?? null,
      },
    });
  }

  async update(id: bigint, dto: UpdateMasterDataDto, userId?: bigint) {
    await this.findOne(id);
    return this.prisma.masterData.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.abbr !== undefined && { abbr: dto.abbr }),
        ...(dto.json_definition !== undefined && { json_definition: dto.json_definition }),
        ...(dto.is_active !== undefined && { is_active: dto.is_active }),
        updated_by: userId ?? null,
      },
    });
  }

  async remove(id: bigint) {
    await this.findOne(id);
    return this.prisma.masterData.delete({ where: { id } });
  }

  async toggleActive(id: bigint) {
    const row = await this.findOne(id);
    return this.prisma.masterData.update({
      where: { id },
      data: { is_active: !row.is_active },
    });
  }

  async bulkImport(masterDefinitionId: number, rows: { name: string; abbr?: string; [key: string]: any }[], userId?: bigint) {
    const def = await this.prisma.masterDefinition.findUnique({ where: { id: masterDefinitionId } });
    if (!def) throw new NotFoundException(`Master definition #${masterDefinitionId} not found`);

    const results = { success: 0, failed: 0, errors: [] as any[] };

    for (let i = 0; i < rows.length; i++) {
      const { name, abbr, ...rest } = rows[i];
      if (!name) {
        results.failed++;
        results.errors.push({ row: i + 1, error: 'Name is required' });
        continue;
      }
      try {
        const code = await this.getDefinitionCode(masterDefinitionId);
        await this.prisma.masterData.create({
          data: {
            code,
            name,
            abbr: abbr ?? null,
            master_definition_id: masterDefinitionId,
            json_definition: Object.keys(rest).length > 0 ? rest : undefined,
            is_active: true,
            created_by: userId ?? null,
            updated_by: userId ?? null,
          },
        });
        results.success++;
      } catch (e) {
        results.failed++;
        results.errors.push({ row: i + 1, error: e.message });
      }
    }

    return results;
  }
}
