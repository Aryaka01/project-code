import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class MasterReferenceService {
  constructor(private readonly prisma: PrismaService) {}

  // All references for a data row
  async findByDataId(fromDataId: bigint) {
    return this.prisma.masterDataReference.findMany({
      where: { from_data_id: fromDataId },
      include: { toData: true },
    });
  }

  // Orphan check — references where fromData or toData is inactive
  async findOrphans() {
    const refs = await this.prisma.masterDataReference.findMany({
      include: { fromData: true, toData: true },
    });
    return refs.filter((r) => !r.fromData.is_active || !r.toData.is_active);
  }

  // Cleanup orphan references
  async cleanupOrphans() {
    const orphans = await this.findOrphans();
    const ids = orphans.map((o) => o.id);
    if (ids.length === 0) return { deleted: 0 };
    await this.prisma.masterDataReference.deleteMany({ where: { id: { in: ids } } });
    return { deleted: ids.length };
  }

  // Stats
  async getStats() {
    const total = await this.prisma.masterDataReference.count();
    const byColumnKey = await this.prisma.masterDataReference.groupBy({
      by: ['column_key'],
      _count: { column_key: true },
      orderBy: { _count: { column_key: 'desc' } },
    });
    return { total, byColumnKey };
  }
}
