import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MasterDataService } from './master-data.service';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { Public } from '../../../common/public.decorator';

@Controller('master/data')
export class MasterDataController {
  constructor(private masterDataService: MasterDataService) {}

  /**
   * Get master data by master definition code
   * Query param: master_code (e.g., 'DEPARTMENT', 'SUB_DEPARTMENT')
   * This is public so frontend can fetch dropdown options
   */
  @Public()
  @Get()
  async findByMasterCode(
    @Query('master_code') masterCode: string,
    @Query('is_active') isActive?: string,
    @Query('tenant_id') tenantId?: string,
  ) {
    const filters: any = {};

    if (isActive !== undefined) {
      filters.is_active = isActive === 'true';
    }

    if (tenantId !== undefined) {
      filters.tenant_id = parseInt(tenantId, 10);
    }

    if (!masterCode) {
      return {
        error: 'master_code query parameter is required',
      };
    }

    return this.masterDataService.findByMasterCode(masterCode, filters);
  }

  /**
   * Get master data by master definition ID (paginated)
   * Used by the Dynamic Master Data component to list all records for a master
   * Query params: search, page, limit, is_active
   */
  @Public()
  @Get('by-master/:masterId')
  async findByMasterId(
    @Param('masterId') masterId: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('is_active') isActive?: string,
  ) {
    const filters: any = {};

    if (isActive !== undefined) {
      filters.is_active = isActive === 'true';
    }

    const pagination = {
      search: search || undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    };

    return this.masterDataService.findByMasterId(parseInt(masterId, 10), filters, pagination);
  }

  /**
   * Get single master data record by ID
   */
  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.masterDataService.findOne(BigInt(id));
  }

  /**
   * Get linked master data (for cascading dropdowns)
   * Example: Get sub-departments linked to a selected department
   * @param fromDataId - The source master data ID
   * @param columnKey - The column key in MasterDataReference
   * @param toMasterCode - The target master code (e.g., 'SUB_DEPARTMENT')
   */
  @Public()
  @Get('linked/:fromDataId/:toMasterCode')
  async getLinkedData(
    @Param('fromDataId') fromDataId: string,
    @Param('toMasterCode') toMasterCode: string,
    @Query('columnKey') columnKey: string = 'parent_id',
  ) {
    return this.masterDataService.getLinkedData(
      BigInt(fromDataId),
      columnKey,
      toMasterCode,
    );
  }

  /**
   * Create new master data record (requires auth)
   */
  @UseGuards(JwtGuard)
  @Post()
  async create(@Body() data: any) {
    return this.masterDataService.create(data);
  }

  /**
   * Update master data record (requires auth)
   */
  @UseGuards(JwtGuard)
  @Put(':id')
  async update(@Param('id') id: string, @Body() data: any) {
    return this.masterDataService.update(BigInt(id), data);
  }

  /**
   * Delete master data record (requires auth)
   */
  @UseGuards(JwtGuard)
  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.masterDataService.delete(BigInt(id));
  }
}
