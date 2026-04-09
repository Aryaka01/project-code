import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class MasterDataService {
  constructor(private prisma: PrismaService) {}

  /**
   * Helper: Transform database response to frontend format
   * Extracts name, abbr from data JSON and returns proper format
   */
  private formatMasterData(record: any) {
    const { id, data, is_active, created_at, updated_at } = record;
    const { name, abbr, ...extraFields } = data || {};

    return {
      id: id.toString(),
      name,
      abbr,
      json_definition: Object.keys(extraFields).length > 0 ? extraFields : null,
      is_active,
      created_at,
      updated_at,
      master_definition_name: record.master?.name ?? null,
      created_by_email: record.createdBy?.email ?? null,
      updated_by_email: record.updatedBy?.email ?? null,
      ...record,
    };
  }

  /**
   * Get master data records by master definition code
   * @param masterCode - The code of the master definition (e.g., 'DEPARTMENT', 'SUB_DEPARTMENT')
   * @param filters - Optional filters
   * @returns Array of master data records
   */
  async findByMasterCode(
    masterCode: string,
    filters?: { is_active?: boolean; tenant_id?: number },
  ) {
    // First, find the master definition by code
    const masterDef = await this.prisma.masterDefinition.findFirst({
      where: {
        code: masterCode,
      },
    });

    if (!masterDef) {
      return [];
    }

    // Build where clause for master data
    const where: any = {
      master_id: masterDef.id,
    };

    if (filters?.is_active !== undefined) {
      where.is_active = filters.is_active;
    }

    if (filters?.tenant_id !== undefined) {
      where.tenant_id = filters.tenant_id;
    } else {
      // If no tenant filter, get system-level master data (tenant_id is null)
      where.tenant_id = null;
    }

    // Fetch master data records
    const masterData = await this.prisma.masterData.findMany({
      where,
      orderBy: {
        created_at: 'asc',
      },
    });

    // Transform and return
    return masterData.map((record) => this.formatMasterData(record));
  }

  /**
   * Get all master data for a specific master definition ID (with pagination)
   */
  async findByMasterId(
    masterId: number,
    filters?: { is_active?: boolean },
    pagination?: { search?: string; page?: number; limit?: number }
  ) {
    const where: any = {
      master_id: masterId,
    };

    if (filters?.is_active !== undefined) {
      where.is_active = filters.is_active;
    }

    // Add search filter if provided - search in the JSON data field
    if (pagination?.search) {
      where.data = {
        search: pagination.search,
      };
    }

    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    // Get total count for pagination
    const total = await this.prisma.masterData.count({ where });

    // Fetch paginated data
    const dbData = await this.prisma.masterData.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        created_at: 'asc',
      },
      include: {
        master: true,
        createdBy: { select: { email: true } },
        updatedBy: { select: { email: true } },
      },
    });

    return {
      total,
      page,
      limit,
      data: dbData.map((record) => this.formatMasterData(record)),
    };
  }

  /**
   * Get a single master data record by ID
   */
  /**
   * Get master data records filtered by parent_id
   * e.g. all Districts where parent_id = <state_id>
   */
  async findByParent(masterCode: string, parentId?: bigint) {
    const masterDef = await this.prisma.masterDefinition.findFirst({
      where: { code: masterCode.toUpperCase() },
    });
    if (!masterDef) return [];

    const records = await this.prisma.masterData.findMany({
      where: { master_id: masterDef.id, is_active: true },
      orderBy: { created_at: 'asc' },
    });

    const formatted = records.map((r) => this.formatMasterData(r));

    // Filter by parent_id if provided
    if (parentId !== undefined) {
      return formatted.filter((r) => {
        const pid = r.json_definition?.parent_id ?? (r as any).data?.parent_id;
        return pid !== undefined && BigInt(pid) === parentId;
      });
    }

    return formatted;
  }

  async findOne(id: bigint) {
    const record = await this.prisma.masterData.findUnique({
      where: {
        id,
      },
      include: {
        master: true,
        referencesFrom: true,
        referencesTo: true,
      },
    });

    return record ? this.formatMasterData(record) : null;
  }

  private async checkDuplicateName(name: string, masterId: number, excludeId?: bigint) {
    const rows: any[] = await this.prisma.$queryRaw`
      SELECT id FROM master_data
      WHERE master_id = ${masterId}
        AND LOWER(data->>'name') = LOWER(${name.trim()})
      LIMIT 1
    `;
    if (rows.length > 0) {
      if (excludeId && BigInt(rows[0].id) === excludeId) return;
      throw new ConflictException(
        `"${name}" already exists in this master definition. Please use a different name.`,
      );
    }
  }

  /**
   * Create new master data record
   * Frontend sends: { name, abbr, master_definition_id, json_definition, tenant_id }
   * Prisma schema requires: { master_id, data (JSON), tenant_id }
   */
  async create(payload: any, userId?: bigint) {
    const {
      name,
      abbr,
      master_definition_id,
      json_definition,
      tenant_id,
      is_active,
    } = payload;

    // Validate required fields
    if (!name) {
      throw new Error('name is required');
    }
    if (!master_definition_id) {
      throw new Error('master_definition_id is required');
    }

    await this.checkDuplicateName(name, master_definition_id);

    // Get the master definition to use its code for the data record
    const masterDef = await this.prisma.masterDefinition.findUnique({
      where: { id: master_definition_id },
      select: { code: true },
    });
    if (!masterDef) throw new Error('Master definition not found');

    // Build the data JSON object containing name, abbr, and extra fields
    const dataJson: any = {
      name,
      ...(abbr && { abbr }),
      ...(json_definition && { ...json_definition }),
    };

    // Create the master data record
    const created = await this.prisma.masterData.create({
      data: {
        master_id: master_definition_id,
        code: masterDef.code,
        data: dataJson,
        tenant_id: tenant_id || null,
        is_active: is_active !== undefined ? is_active : true,
        ...(userId && { created_by: userId, updated_by: userId }),
      },
      include: {
        master: true,
        createdBy: { select: { email: true } },
        updatedBy: { select: { email: true } },
      },
    });

    return this.formatMasterData(created);
  }

  /**
   * Update master data record
   * Frontend sends: { name, abbr, json_definition, is_active, ... }
   * Transforms to Prisma schema: { data (JSON), is_active, ... }
   */
  async update(id: bigint, payload: any, userId?: bigint) {
    const { name, abbr, json_definition, is_active, master_definition_id } = payload;

    if (name !== undefined && master_definition_id) {
      await this.checkDuplicateName(name, master_definition_id, id);
    }

    // Build the data JSON object
    const dataJson: any = {};

    if (name !== undefined) dataJson.name = name;
    if (abbr !== undefined) dataJson.abbr = abbr;
    if (json_definition !== undefined) {
      Object.assign(dataJson, json_definition);
    }

    // Prepare update data for Prisma
    const updateData: any = {};

    if (Object.keys(dataJson).length > 0) {
      updateData.data = dataJson;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (userId) {
      updateData.updated_by = userId;
    }

    const updated = await this.prisma.masterData.update({
      where: { id },
      data: updateData,
      include: {
        master: true,
        createdBy: { select: { email: true } },
        updatedBy: { select: { email: true } },
      },
    });

    return this.formatMasterData(updated);
  }

  /**
   * Import master data from CSV text
   * Expected CSV columns: name, abbr (optional), then any extra fields
   */
  async importFromCsv(masterId: number, csvText: string, userId?: bigint) {
    const lines = csvText.replace(/\r/g, '').split('\n').filter((l) => l.trim());
    if (lines.length < 2) throw new Error('CSV must have a header row and at least one data row');

    const masterDef = await this.prisma.masterDefinition.findUnique({
      where: { id: masterId },
      select: { code: true },
    });
    if (!masterDef) throw new Error('Master definition not found');

    // Parse header
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));

    const results = { created: 0, skipped: 0, errors: [] as string[] };

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.trim().replace(/"/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => { row[h] = values[idx] || ''; });

      const name = row['name'];
      if (!name) { results.errors.push(`Row ${i + 1}: name is required`); continue; }

      try {
        // Check duplicate
        const existing: any[] = await this.prisma.$queryRaw`
          SELECT id FROM master_data WHERE master_id = ${masterId} AND LOWER(data->>'name') = LOWER(${name.trim()}) LIMIT 1
        `;
        if (existing.length > 0) { results.skipped++; continue; }

        const dataJson: any = { name };
        if (row['abbr']) dataJson.abbr = row['abbr'];
        // Extra fields beyond name/abbr
        headers.forEach((h) => {
          if (h !== 'name' && h !== 'abbr' && row[h]) dataJson[h] = row[h];
        });

        await this.prisma.masterData.create({
          data: {
            master_id: masterId,
            code: masterDef.code,
            data: dataJson,
            tenant_id: null,
            is_active: true,
            ...(userId && { created_by: userId, updated_by: userId }),
          },
        });
        results.created++;
      } catch (e: any) {
        results.errors.push(`Row ${i + 1}: ${e.message}`);
      }
    }

    return results;
  }

  /**
   * Toggle active status of master data record
   */
  async toggleActive(id: bigint, userId?: bigint) {
    const record = await this.prisma.masterData.findUnique({ where: { id } });
    if (!record) throw new Error('Record not found');
    const updated = await this.prisma.masterData.update({
      where: { id },
      data: {
        is_active: !record.is_active,
        ...(userId && { updated_by: userId }),
      },
      include: {
        master: true,
        createdBy: { select: { email: true } },
        updatedBy: { select: { email: true } },
      },
    });
    return this.formatMasterData(updated);
  }

  /**
   * Delete master data record
   */
  async delete(id: bigint) {
    return this.prisma.masterData.delete({
      where: { id },
    });
  }

  /**
   * Get master data for dropdown/select options
   * Useful for cascading selects where sub-departments depend on selected department
   */
  async getLinkedData(
    fromDataId: bigint,
    columnKey: string,
    toMasterCode: string,
  ) {
    // Find the target master definition
    const toMasterDef = await this.prisma.masterDefinition.findFirst({
      where: { code: toMasterCode },
    });

    if (!toMasterDef) {
      return [];
    }

    // Get references from the source data to target master data
    const references = await this.prisma.masterDataReference.findMany({
      where: {
        from_data_id: fromDataId,
        column_key: columnKey,
      },
      include: {
        toData: true,
      },
    });

    return references.map((ref) => ref.toData);
  }
}
