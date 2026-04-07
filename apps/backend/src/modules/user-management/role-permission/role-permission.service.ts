import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/modules/database/prisma.service';
import { CreateRolePermissionDto } from './dto/create-role-permission.dto';
import { UpdateRolePermissionDto } from './dto/update-role-permission.dto';

@Injectable()
export class RolePermissionService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateRolePermissionDto, userId: bigint) {
    return this.prisma.rolePermission.create({
      data: {
        role_id: dto.role_id,
        permission_id: dto.permission_id,
        effect: dto.effect ?? 'ALLOW',
        created_by: userId,
      },
    });
  }

  update(id: number, dto: UpdateRolePermissionDto) {
    return this.prisma.rolePermission.update({
      where: { id },
      data: dto,
    });
  }

  findByRole(roleId: number) {
    return this.prisma.rolePermission.findMany({
      where: { role_id: roleId },
      include: { permission: true },
    });
  }
}
