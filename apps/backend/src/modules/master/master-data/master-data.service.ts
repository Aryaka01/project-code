import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class MasterDataService {
  constructor(private prisma: PrismaService) {}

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

    return masterData;
  }

  /**
   * Get all master data for a specific master definition ID
   */
  async findByMasterId(masterId: number, filters?: { is_active?: boolean }) {
    const where: any = {
      master_id: masterId,
    };

    if (filters?.is_active !== undefined) {
      where.is_active = filters.is_active;
    }

    return this.prisma.masterData.findMany({
      where,
      orderBy: {
        created_at: 'asc',
      },
    });
  }

  /**
   * Get a single master data record by ID
   */
  async findOne(id: bigint) {
    return this.prisma.masterData.findUnique({
      where: {
        id,
      },
      include: {
        master: true,
        referencesFrom: true,
        referencesTo: true,
      },
    });
  }

  /**
   * Create new master data record
   */
  async create(data: any) {
    return this.prisma.masterData.create({
      data,
    });
  }

  /**
   * Update master data record
   */
  async update(id: bigint, data: any) {
    return this.prisma.masterData.update({
      where: { id },
      data,
    });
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
