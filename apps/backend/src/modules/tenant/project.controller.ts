import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { ProjectService } from './project.service';
import { PrismaClient } from '@prisma/client';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';

type TenantProjectCreateData = Parameters<PrismaClient['tenantProject']['create']>[0] extends {
  data: infer D;
}
  ? D
  : never;
type TenantProjectUpdateData = Parameters<PrismaClient['tenantProject']['update']>[0] extends {
  data: infer D;
}
  ? D
  : never;

// DTO for creating a project
interface CreateProjectDto {
  name: string;
  code: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  is_active?: boolean;
  tenant_id?: number;
}

@Controller('projects')
@SkipResourceCheck()
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  async create(@Body() createProjectDto: CreateProjectDto, @Req() req: Record<string, unknown>) {
    // If tenant_id is not provided, try to get it from the request
    // For now, default to tenant_id: 1 if not provided (assumes single tenant or admin context)
    const tenantId = createProjectDto.tenant_id || (req.tenant_id as number) || 1;

    if (!tenantId) {
      throw new BadRequestException('tenant_id is required');
    }

    const submitData: TenantProjectCreateData = {
      name: createProjectDto.name,
      code: createProjectDto.code,
      tenant_id: tenantId,
      is_active: createProjectDto.is_active ?? true,
    };

    if (createProjectDto.description) {
      submitData.description = createProjectDto.description;
    }
    if (createProjectDto.start_date) {
      submitData.start_date = new Date(createProjectDto.start_date);
    }
    if (createProjectDto.end_date) {
      submitData.end_date = new Date(createProjectDto.end_date);
    }

    return this.projectService.create(submitData);
  }

  @Get()
  findAll() {
    return this.projectService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.projectService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() updateProjectDto: TenantProjectUpdateData) {
    return this.projectService.update(id, updateProjectDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.projectService.remove(id);
  }
}
