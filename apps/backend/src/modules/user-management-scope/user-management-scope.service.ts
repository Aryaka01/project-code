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

  private buildAssignmentIdentifier(
    assignmentId: number,
    roleId: number,
    transferOrderNo?: string | null,
  ): string {
    const safeTransferOrderNo =
      transferOrderNo && transferOrderNo.trim().length > 0
        ? transferOrderNo.trim()
        : 'NA';

    return `ASG-${assignmentId}-R${roleId}-TO-${safeTransferOrderNo}`;
  }

  private async resolveAssignmentIdentifier(assignmentInput: string) {
    const normalizedInput = assignmentInput.trim();
    const parsedId = Number(normalizedInput);
    const isNumericId = Number.isInteger(parsedId) && parsedId > 0;

    const assignment = await this.prisma.userRoleAssignment.findFirst({
      where: isNumericId
        ? {
            OR: [
              { id: parsedId },
              { assignment_identifier: normalizedInput },
            ],
          }
        : { assignment_identifier: normalizedInput },
      select: {
        id: true,
        role_id: true,
        transfer_order_no: true,
        assignment_identifier: true,
      },
    });

    if (!assignment) {
      throw new NotFoundException(
        `UserRoleAssignment with assignment identifier ${normalizedInput} not found`,
      );
    }

    if (assignment.assignment_identifier) {
      return assignment.assignment_identifier;
    }

    const generated = this.buildAssignmentIdentifier(
      assignment.id,
      assignment.role_id,
      assignment.transfer_order_no,
    );

    await this.prisma.userRoleAssignment.update({
      where: { id: assignment.id },
      data: { assignment_identifier: generated },
    });

    return generated;
  }

  async create(dto: CreateUserManagementScopeDto) {
    const assignmentIdentifier = await this.resolveAssignmentIdentifier(
      dto.assignment_id,
    );

    return this.prisma.userAssignmentScope.create({
      data: {
        assignment_id: assignmentIdentifier,
        assignment_identifier: assignmentIdentifier,
        scope_type: dto.scope_type,
        scope_id: dto.scope_id,
        scope_label: dto.scope_label,
        tenant_id: dto.tenant_id,
        project_id: dto.project_id,
        is_active: dto.is_active,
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

    const assignmentId = dto.assignment_id ?? existing.assignment_id;
    const assignmentIdentifier = await this.resolveAssignmentIdentifier(
      assignmentId,
    );

    const data: {
      assignment_id?: string;
      assignment_identifier?: string;
      scope_type?: ScopeType;
      scope_id?: number;
      scope_label?: string;
      tenant_id?: number;
      project_id?: number;
      is_active?: boolean;
      updated_at: Date;
    } = {
      updated_at: new Date(),
      assignment_identifier: assignmentIdentifier,
    };

    if (dto.assignment_id !== undefined) data.assignment_id = assignmentIdentifier;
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
    return this.prisma.userAssignmentScope.findMany({
      include: {
        assignment: {
          select: {
            id: true,
            assignment_identifier: true,
            role_id: true,
            transfer_order_no: true,
          },
        },
      },
    });
  }

  async findOne(id: number) {
    const scope = await this.prisma.userAssignmentScope.findUnique({
      where: { id },
      include: {
        assignment: {
          select: {
            id: true,
            assignment_identifier: true,
            role_id: true,
            transfer_order_no: true,
          },
        },
      },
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
