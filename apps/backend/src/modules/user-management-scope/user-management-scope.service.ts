import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ScopeType } from '@prisma/client';
import {
  CreateUserManagementScopeDto,
  UpdateUserManagementScopeDto,
} from './dto';

@Injectable()
export class UserManagementScopeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserManagementScopeDto) {
    return this.prisma.userAssignmentScope.create({
      data: {
        assignment_id: dto.assignment_id,
        scope_type: dto.scope_type,
        scope_id: dto.scope_id,
        scope_label: dto.scope_label,
        tenant_id: dto.tenant_id,
        project_id: dto.project_id,
        is_active: dto.is_active,
        // updated_at: null,
      },
    });
  }

  async update(id: number, dto: UpdateUserManagementScopeDto) {
    const existing = await this.prisma.userAssignmentScope.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `UserAssignmentScope with ID ${id} not found`,
      );
    }

    const data: {
      assignment_id?: number;
      scope_type?: ScopeType;
      scope_id?: number;
      scope_label?: string;
      tenant_id?: number;
      project_id?: number;
      is_active?: boolean;
      updated_at: Date;
    } = {
      updated_at: new Date(),
    };
    if (dto.assignment_id !== undefined) data.assignment_id = dto.assignment_id;
    if (dto.scope_type !== undefined) data.scope_type = dto.scope_type;
    if (dto.scope_id !== undefined) data.scope_id = dto.scope_id;
    if (dto.scope_label !== undefined) data.scope_label = dto.scope_label;
    if (dto.tenant_id !== undefined) data.tenant_id = dto.tenant_id;
    if (dto.project_id !== undefined) data.project_id = dto.project_id;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;

    return this.prisma.userAssignmentScope.update({
      where: { id },
      data,
    });
  }

  async findAll() {
    return this.prisma.userAssignmentScope.findMany();
  }

  async findOne(id: number) {
    const scope = await this.prisma.userAssignmentScope.findUnique({
      where: { id },
    });

    if (!scope) {
      throw new NotFoundException(
        `UserAssignmentScope with ID ${id} not found`,
      );
    }

    return scope;
  }

  async remove(id: number) {
    const existing = await this.prisma.userAssignmentScope.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `UserAssignmentScope with ID ${id} not found`,
      );
    }

    return this.prisma.userAssignmentScope.delete({
      where: { id },
    });
  }
}