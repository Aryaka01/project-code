import {
  Injectable, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMasterDataDto } from './dto/create-master-data.dto';
import { UpdateMasterDataDto } from './dto/update-master-data.dto';
import { MasterColumnDataType } from '@prisma/client';

@Injectable()
export class MasterDataService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Validate JSONB data against column definitions ───────────────────────
  private async validateData(masterId: number, data: Record<string, any>) {
    const columns = await this.prisma.masterColumnDefinition.findMany({
      where: { master_id: masterId },
    });

    const errors: string[] = [];

    for (const col of columns) {
      const val = data[col.column_key];

      // Required check
      if (col.is_required && (val === undefined || val === null || val === '')) {
        errors.push(`"${col.column_label}" is required`);
        continue;
      }
      if (val === undefined || val === null) continue;

      // Type checks
      if (col.data_type === MasterColumnDataType.NUMBER && isNaN(Number(val))) {
        errors.push(`"${col.column_label}" must be a number`);
      }
      if (col.data_type === MasterColumnDataType.BOOLEAN && typeof val !== 'boolean') {
        errors.push(`"${col.column_label}" must be true or false`);
      }
      if (col.data_type === MasterColumnDataType.DATE && isNaN(Date.parse(val))) {
        errors.push(`"${col.column_label}" must be a valid date`);
      }

      // Validation rules (min, max, minLength, maxLength, regex)
      if (col.validation) {
        const v = col.validation as any;
        if (v.minLength && String(val).length < v.minLength)
          errors.push(`"${col.column_label}" min length is ${v.minLength}`);
        if (v.maxLength && String(val).length > v.maxLength)
          errors.push(`"${col.column_label}" max length is ${v.maxLength}`);
        if (v.min !== undefined && Number(val) < v.min)
          errors.push(`"${col.column_label}" minimum value is ${v.min}`);
        if (v.max !== undefined && Number(val) > v.max)
          errors.push(`"${col.column_label}" maximum value is ${v.max}`);
        if (v.regex && !new RegExp(v.regex).test(String(val)))
          errors.push(`"${col.column_label}" format is invalid`);
      }
    }

    if (errors.length > 0) throw new BadRequestException(errors);
  }

  // ─── Auto-create references for SELECT (MASTER source) columns ────────────
  private async createReferences(dataId: bigint, masterId: number, data: Record<string, any>) {
    const columns = await this.prisma.masterColumnDefinition.findMany({
      where: {
        master_id: masterId,
        data_type: { in: [MasterColumnDataType.SELECT, MasterColumnDataType.MULTI_SELECT] },
      },
    });

    for (const col of columns) {
      if (!col.options) continue;
      const opts = col.options as any;
      if (opts.source !== 'MASTER') continue;

      const val = data[col.column_key];
      if (val === undefined || val === null) continue;

      const values = Array.isArray(val) ? val : [val];
      for (const v of values) {
        const toDataId = BigInt(v);
        await this.prisma.masterDataReference.upsert({
          where: {
            from_data_id_to_data_id_column_key: {
              from_data_id: dataId,
              to_data_id: toDataId,
              column_key: col.column_key,
            },
          },
          create: { from_data_id: dataId, to_data_id: toDataId, column_key: col.column_key },
          update: {},
        });
      }
    }
  }

  // ─── Remove stale references when data is updated ─────────────────────────
  private async removeReferences(dataId: bigint, columnKey: string) {
    await this.prisma.masterDataReference.deleteMany({
      where: { from_data_id: dataId, column_key: columnKey },
    });
  }

  // ─── CREATE ───────────────────────────────────────────────────────────────
  async create(dto: CreateMasterDataDto, userId?: bigint) {
    const master = await this.prisma.masterDefinition.findUnique({
      where: { id: dto.master_id },
    });
    if (!master) throw new NotFoundException(`Master definition #${dto.master_id} not found`);

    await this.validateData(dto.master_id, dto.data);

    const row = await this.prisma.masterData.create({
      data: {
        master_id: dto.master_id,
        tenant_id: dto.tenant_id ?? null,
        data: dto.data,
        is_active: dto.is_active ?? true,
        created_by: userId ?? null,
        updated_by: userId ?? null,
      },
    });

    await this.createReferences(row.id, dto.master_id, dto.data);
    return row;
  }

  // ─── FIND ALL (with search, filter, pagination) ───────────────────────────
  async findAll(
    masterId: number,
    options: {
      tenantId?: number;
      search?: string;
      page?: number;
      limit?: number;
      isActive?: boolean;
    } = {},
  ) {
    const { tenantId, search, page = 1, limit = 25, isActive } = options;

    const master = await this.prisma.masterDefinition.findUnique({
      where: { id: masterId },
      include: { columns: { where: { is_searchable: true } } },
    });
    if (!master) throw new NotFoundException(`Master definition #${masterId} not found`);

    const where: any = { master_id: masterId };
    if (tenantId !== undefined)
      where.OR = [{ tenant_id: tenantId }, { tenant_id: null }];
    if (isActive !== undefined) where.is_active = isActive;

    // JSONB search across searchable columns
    if (search && master.columns.length > 0) {
      where.OR = master.columns.map((col) => ({
        data: { path: [col.column_key], string_contains: search, mode: 'insensitive' },
      }));
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.masterData.count({ where }),
      this.prisma.masterData.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
    ]);

    return { total, page, limit, data: rows };
  }

  // ─── FIND ONE ─────────────────────────────────────────────────────────────
  async findOne(id: bigint) {
    const row = await this.prisma.masterData.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Master data #${id} not found`);
    return row;
  }

  // ─── Cascading dropdown — get children by parent reference ────────────────
  async findCascaded(masterId: number, parentColumnKey: string, parentDataId: bigint) {
    const refs = await this.prisma.masterDataReference.findMany({
      where: { to_data_id: parentDataId, column_key: parentColumnKey },
      include: { fromData: true },
    });
    return refs
      .map((r) => r.fromData)
      .filter((d) => d.master_id === masterId && d.is_active);
  }

  // ─── UPDATE ───────────────────────────────────────────────────────────────
  async update(id: bigint, dto: UpdateMasterDataDto, userId?: bigint) {
    const row = await this.findOne(id);

    if (dto.data) {
      await this.validateData(row.master_id, dto.data);

      // Remove old references for updated SELECT columns, recreate
      const columns = await this.prisma.masterColumnDefinition.findMany({
        where: {
          master_id: row.master_id,
          data_type: { in: [MasterColumnDataType.SELECT, MasterColumnDataType.MULTI_SELECT] },
        },
      });
      for (const col of columns) {
        if (dto.data[col.column_key] !== undefined) {
          await this.removeReferences(id, col.column_key);
        }
      }
    }

    const updated = await this.prisma.masterData.update({
      where: { id },
      data: {
        ...(dto.data && { data: dto.data }),
        ...(dto.is_active !== undefined && { is_active: dto.is_active }),
        updated_by: userId ?? null,
      },
    });

    if (dto.data) {
      await this.createReferences(id, row.master_id, dto.data);
    }

    return updated;
  }

  // ─── REMOVE ───────────────────────────────────────────────────────────────
  async remove(id: bigint) {
    await this.findOne(id);
    return this.prisma.masterData.delete({ where: { id } });
  }

  // ─── CSV BULK IMPORT ──────────────────────────────────────────────────────
  async bulkImport(
    masterId: number,
    rows: Record<string, any>[],
    userId?: bigint,
  ) {
    const master = await this.prisma.masterDefinition.findUnique({ where: { id: masterId } });
    if (!master) throw new NotFoundException(`Master definition #${masterId} not found`);
    if (!master.allow_import) throw new BadRequestException(`CSV import not allowed for this master`);

    const results = { success: 0, failed: 0, errors: [] as any[] };

    for (let i = 0; i < rows.length; i++) {
      try {
        await this.validateData(masterId, rows[i]);
        const row = await this.prisma.masterData.create({
          data: {
            master_id: masterId,
            data: rows[i],
            is_active: true,
            created_by: userId ?? null,
            updated_by: userId ?? null,
          },
        });
        await this.createReferences(row.id, masterId, rows[i]);
        results.success++;
      } catch (e) {
        results.failed++;
        results.errors.push({ row: i + 1, error: e.message ?? e.response?.message });
      }
    }

    return results;
  }
}
