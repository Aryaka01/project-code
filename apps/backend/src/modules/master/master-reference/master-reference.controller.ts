import { Controller, Get, Delete, Param } from '@nestjs/common';
import { MasterReferenceService } from './master-reference.service';

@Controller('master/references')
export class MasterReferenceController {
  constructor(private readonly service: MasterReferenceService) {}

  @Get('stats')
  getStats() {
    return this.service.getStats();
  }

  @Get('orphans')
  findOrphans() {
    return this.service.findOrphans();
  }

  @Delete('orphans/cleanup')
  cleanupOrphans() {
    return this.service.cleanupOrphans();
  }

  @Get('by-data/:dataId')
  findByDataId(@Param('dataId') dataId: string) {
    return this.service.findByDataId(BigInt(dataId));
  }
}
