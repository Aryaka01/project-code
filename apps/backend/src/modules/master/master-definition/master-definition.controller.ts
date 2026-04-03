import {
  Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe,
  Query, Request,
} from '@nestjs/common';
import { MasterDefinitionService } from './master-definition.service';
import { CreateMasterDefinitionDto } from './dto/create-master-definition.dto';
import { UpdateMasterDefinitionDto } from './dto/update-master-definition.dto';

@Controller('master/definitions')
export class MasterDefinitionController {
  constructor(private readonly service: MasterDefinitionService) {}

  @Post()
  create(@Body() dto: CreateMasterDefinitionDto, @Request() req: any) {
    const userId = BigInt(req.user?.id ?? 1);
    return this.service.create(dto, userId);
  }

  @Get()
  findAll(@Query('tenant_id') tenantId?: string) {
    return this.service.findAll(tenantId ? Number(tenantId) : undefined);
  }

  @Get('by-code/:code')
  findByCode(@Param('code') code: string, @Query('tenant_id') tenantId?: string) {
    return this.service.findByCode(code, tenantId ? Number(tenantId) : undefined);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMasterDefinitionDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/toggle-active')
  toggleActive(@Param('id', ParseIntPipe) id: number) {
    return this.service.toggleActive(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
