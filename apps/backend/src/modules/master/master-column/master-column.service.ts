import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMasterColumnDto } from './dto/create-master-column.dto';
import { UpdateMasterColumnDto } from './dto/update-master-column.dto';

@Injectable()
export class MasterColumnService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMasterColumnDto) {
    const existing = await this.prisma.masterColumnDefinition.findFirst({
      where: { master_id: dto.master_id, column_key: dto.column_key },
    });
    if (existing) {
      throw new ConflictException(`Column key "${dto.column_key}" already exists in this master`);
    }

    return this.prisma.masterColumnDefinition.create({ data: dto });
  }

  async findByMaster(masterId: number) {
    return this.prisma.masterColumnDefinition.findMany({
      where: { master_id: masterId },
      orderBy: { display_order: 'asc' },
    });
  }

  async findOne(id: number) {
    const col = await this.prisma.masterColumnDefinition.findUnique({ where: { id } });
    if (!col) throw new NotFoundException(`Column definition #${id} not found`);
    return col;
  }

  async update(id: number, dto: UpdateMasterColumnDto) {
    await this.findOne(id);
    return this.prisma.masterColumnDefinition.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.masterColumnDefinition.delete({ where: { id } });
  }

  async reorder(masterId: number, orderedIds: number[]) {
    const updates = orderedIds.map((id, index) =>
      this.prisma.masterColumnDefinition.update({
        where: { id },
        data: { display_order: index },
      }),
    );
    return this.prisma.$transaction(updates);
  }
}
