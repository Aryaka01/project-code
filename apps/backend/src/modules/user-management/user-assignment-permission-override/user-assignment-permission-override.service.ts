import { Injectable, NotFoundException } from '@nestjs/common';
// import { PrismaService } from '../../../common/prisma.service';
import { PrismaService } from 'src/modules/database/prisma.service';
import { CreateUserAssignmentPermissionOverrideDto } from './dto/create-user-assignment-permission-override.dto';
import { UpdateUserAssignmentPermissionOverrideDto } from './dto/update-user-assignment-permission-override.dto';


@Injectable()
export class UserAssignmentPermissionOverrideService {
    constructor(private readonly prisma: PrismaService) { }

    create(dto: CreateUserAssignmentPermissionOverrideDto, userId: bigint) {
        return this.prisma.userAssignmentPermissionOverride.create({
            data: {
                assignment_id: dto.assignment_id,
                permission_id: dto.permission_id,
                effect: dto.effect,
                reason: dto.reason,
                created_by: userId,
            },
        });
    }

    async update(id: number, dto: UpdateUserAssignmentPermissionOverrideDto) {
        const existing =
            await this.prisma.userAssignmentPermissionOverride.findUnique({ where: { id } });

        if (!existing) {
            throw new NotFoundException(`Override with ID ${id} not found`);
        }

        return this.prisma.userAssignmentPermissionOverride.update({
            where: { id },
            data: dto,
        });
    }

    async findAll() {
  return this.prisma.userAssignmentPermissionOverride.findMany({
    include: {
      permission: {
        select: {
          id: true,
          action: true,
        },
      },
    },
    orderBy: { id: "asc" },
  });
}

    async findOne(id: number) {
        const record =
            await this.prisma.userAssignmentPermissionOverride.findUnique({ where: { id } });

        if (!record) {
            throw new NotFoundException(`Override with ID ${id} not found`);
        }

        return record;
    }
}
