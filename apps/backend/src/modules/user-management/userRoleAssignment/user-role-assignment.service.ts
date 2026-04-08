import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import {
  CreateUserRoleAssignmentDto,
  UpdateUserRoleAssignmentDto,
} from "./dto";

@Injectable()
export class UserRoleAssignmentService {
  constructor(private readonly prisma: PrismaService) {}

  // ✅ CREATE
  async create(dto: CreateUserRoleAssignmentDto) {
    return this.prisma.userRoleAssignment.create({
      data: {
        user_id: BigInt(dto.userId),
        role_id: dto.roleId,
        tenant_id: dto.tenantId,
        project_id: dto.projectId,

        valid_from: dto.validFrom,
        valid_until: dto.validUntil,

        transfer_order_no: dto.transferOrderNo,
        transfer_reason: dto.transferReason,
        transferred_from_id: dto.transferredFromId,

        assigned_by: dto.assignedBy
          ? BigInt(dto.assignedBy)
          : undefined,

        remarks: dto.remarks,
        is_active: dto.isActive,
      },
    });
  }

  // ✅ UPDATE
  async update(id: number, dto: UpdateUserRoleAssignmentDto) {
    const existing = await this.prisma.userRoleAssignment.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `UserRoleAssignment with ID ${id} not found`,
      );
    }

    return this.prisma.userRoleAssignment.update({
      where: { id },
      data: {
        role_id: dto.roleId,
        tenant_id: dto.tenantId,
        project_id: dto.projectId,

        valid_from: dto.validFrom,
        valid_until: dto.validUntil,

        transfer_order_no: dto.transferOrderNo,
        transfer_reason: dto.transferReason,
        transferred_from_id: dto.transferredFromId,

        assigned_by: dto.assignedBy
          ? BigInt(dto.assignedBy)
          : undefined,

        remarks: dto.remarks,
        is_active: dto.isActive,
        // updated_at handled automatically by Prisma
      },
    });
  }

  // ✅ FIND ALL
  async findAll() {
    return this.prisma.userRoleAssignment.findMany();
  }

  // ✅ FIND ONE
  async findOne(id: number) {
    const assignment =
      await this.prisma.userRoleAssignment.findUnique({
        where: { id },
      });

    if (!assignment) {
      throw new NotFoundException(
        `UserRoleAssignment with ID ${id} not found`,
      );
    }

    return assignment;
  }

  // ✅ DELETE
  async remove(id: number) {
    const existing = await this.prisma.userRoleAssignment.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(
        `UserRoleAssignment with ID ${id} not found`,
      );
    }

    return this.prisma.userRoleAssignment.delete({
      where: { id },
    });
  }
}