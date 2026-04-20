import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, ParseIntPipe } from '@nestjs/common';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';
import { WfeDefinitionService } from './wfe-definition.service';
import { SaveDefinitionDto } from './dto/save-definition.dto';

@SkipResourceCheck()
@UseGuards(JwtGuard)
@Controller('workflow-engine/definitions')
export class WfeDefinitionController {
  constructor(private readonly service: WfeDefinitionService) {}

  @Get()
  findAll(@Query('service_id') service_id?: string) {
    return this.service.findAll(service_id);
  }

  @Get('roles')
  getRoles() {
    return this.service.getRoles();
  }

  @Get('tenants')
  getTenants() {
    return this.service.getTenants();
  }

  @Get('projects')
  getProjects(@Query('tenant_id') tenant_id: string) {
    return this.service.getProjects(Number(tenant_id));
  }

  @Get('services')
  getServices(@Query('tenant_id') tenant_id: string, @Query('project_id') project_id: string) {
    return this.service.getServices(Number(tenant_id), Number(project_id));
  }

  @Get('active/:service_id')
  getActive(@Param('service_id') service_id: string) {
    return this.service.getActiveForService(service_id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SaveDefinitionDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<SaveDefinitionDto>) {
    return this.service.update(id, dto);
  }

  @Put(':id/publish')
  publish(@Param('id', ParseIntPipe) id: number) {
    return this.service.publish(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
