import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, Request,
  UploadedFile, UseInterceptors, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MasterDataService } from './master-data.service';
import { CreateMasterDataDto } from './dto/create-master-data.dto';
import { UpdateMasterDataDto } from './dto/update-master-data.dto';

@Controller('master/data')
export class MasterDataController {
  constructor(private readonly service: MasterDataService) {}

  @Post()
  create(@Body() dto: CreateMasterDataDto, @Request() req: any) {
    const userId = req.user?.id ? BigInt(req.user.id) : undefined;
    return this.service.create(dto, userId);
  }

  @Get(':masterId')
  findAll(
    @Param('masterId') masterId: string,
    @Query('tenant_id') tenantId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('is_active') isActive?: string,
  ) {
    return this.service.findAll(Number(masterId), {
      tenantId: tenantId ? Number(tenantId) : undefined,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
    });
  }

  @Get(':masterId/cascaded')
  findCascaded(
    @Param('masterId') masterId: string,
    @Query('parent_column_key') parentColumnKey: string,
    @Query('parent_data_id') parentDataId: string,
  ) {
    if (!parentColumnKey || !parentDataId) {
      throw new BadRequestException('parent_column_key and parent_data_id are required');
    }
    return this.service.findCascaded(Number(masterId), parentColumnKey, BigInt(parentDataId));
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMasterDataDto, @Request() req: any) {
    const userId = req.user?.id ? BigInt(req.user.id) : undefined;
    return this.service.update(BigInt(id), dto, userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(BigInt(id));
  }

  // CSV import — expects JSON array (parsed from CSV by frontend)
  @Post(':masterId/import')
  @UseInterceptors(FileInterceptor('file'))
  async importCsv(
    @Param('masterId') masterId: string,
    @UploadedFile() file: Express.Multer.File,
    @Request() req: any,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    const userId = req.user?.id ? BigInt(req.user.id) : undefined;

    // Parse CSV to JSON rows
    const rows = this.parseCsv(file.buffer.toString('utf8'));
    return this.service.bulkImport(Number(masterId), rows, userId);
  }

  private parseCsv(content: string): Record<string, any>[] {
    const lines = content.trim().split('\n');
    if (lines.length < 2) throw new BadRequestException('CSV must have header + at least 1 row');
    const headers = lines[0].split(',').map((h) => h.trim().replace(/"/g, ''));
    return lines.slice(1).map((line) => {
      const values = line.split(',').map((v) => v.trim().replace(/"/g, ''));
      const row: Record<string, any> = {};
      headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
      return row;
    });
  }
}
