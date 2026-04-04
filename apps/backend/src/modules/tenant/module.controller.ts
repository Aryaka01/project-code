import { Controller, Get, Post, Body, Patch, Param, Delete, ParseIntPipe, Req, BadRequestException } from '@nestjs/common';
import { ModuleService } from './module.service';
import { PrismaClient } from '@prisma/client';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';

// Version-proof types derived from client methods
type ModuleCreateData = Parameters<PrismaClient['module']['create']>[0] extends { data: infer D } ? D : never;
type ModuleUpdateData = Parameters<PrismaClient['module']['update']>[0] extends { data: infer D } ? D : never;

// DTO for creating a module
interface CreateModuleDto {
  code: string;
  name: string;
  name_hindi?: string;
  route?: string;
  icon?: string;
  portal: 'ADMIN' | 'DEPARTMENT' | 'APPLICANT';
  order?: number;
  is_leaf?: boolean;
  is_active?: boolean;
  parent_id?: number;
  tenant_id?: number;
}

@Controller('modules')
@SkipResourceCheck()
export class ModuleController {
  constructor(private readonly moduleService: ModuleService) {}

  @Post()
  async create(@Body() createModuleDto: CreateModuleDto, @Req() req: Record<string, unknown>) {
    // If tenant_id is not provided, try to get it from the request
    // For now, default to tenant_id: 1 if not provided (assumes single tenant or admin context)
    const tenantId = createModuleDto.tenant_id || (req.tenant_id as number) || 1;

    if (!tenantId) {
      throw new BadRequestException('tenant_id is required');
    }

    const submitData: ModuleCreateData = {
      code: createModuleDto.code,
      name: createModuleDto.name,
      portal: createModuleDto.portal,
      tenant_id: tenantId,
      is_active: createModuleDto.is_active ?? true,
    };

    if (createModuleDto.name_hindi) {
      submitData.name_hindi = createModuleDto.name_hindi;
    }
    if (createModuleDto.route) {
      submitData.route = createModuleDto.route;
    }
    if (createModuleDto.icon) {
      submitData.icon = createModuleDto.icon;
    }
    if (createModuleDto.order !== undefined) {
      submitData.order = createModuleDto.order;
    }
    if (createModuleDto.is_leaf !== undefined) {
      submitData.is_leaf = createModuleDto.is_leaf;
    }
    if (createModuleDto.parent_id) {
      submitData.parent_id = createModuleDto.parent_id;
    }

    return this.moduleService.create(submitData);
  }

  @Get()
  findAll() {
    return this.moduleService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.moduleService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() updateModuleDto: ModuleUpdateData) {
    return this.moduleService.update(id, updateModuleDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.moduleService.remove(id);
  }
}
