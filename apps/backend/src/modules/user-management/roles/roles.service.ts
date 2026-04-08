import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateRoleDto } from './dto/createRole.dto';
import { UpdateRoleDto } from './dto/updateRole.dto';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  // CREATE
  async create(dto: CreateRoleDto) {
    const { projectIds, ...roleData } = dto;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const role = await tx.roles.create({
          data: {
            ...roleData,
            is_system: false,
          },
        });

        if (projectIds?.length) {

            if(!role.tenant_id){
                throw new BadRequestException('Tenanat ID required');
            }
          await this.validateProjects(tx, role.tenant_id, projectIds);

          await tx.roleProject.createMany({
            data: projectIds.map((projectId) => ({
              role_id: role.id,
              project_id: projectId,
            })),
            skipDuplicates: true,
          });
        }

        return role;
      });
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // GET ALL
  async findAll() {
    try {
      return await this.prisma.roles.findMany({
        orderBy: { id: 'desc' },
        include: {
          roleProjects: {
            include: { project: true },
          },
        },
      });
    } catch {
      throw new InternalServerErrorException('Failed to fetch roles');
    }
  }

  // GET ONE
  async findOne(id: number) {
    try {
      const role = await this.prisma.roles.findUnique({
        where: { id },
        include: {
          roleProjects: {
            include: { project: true },
          },
        },
      });

      if (!role) {
        throw new NotFoundException('Role not found');
      }

      return role;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to fetch role');
    }
  }

  // UPDATE
  async update(id: number, dto: UpdateRoleDto) {
    const { projectIds, ...roleData } = dto;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.roles.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundException('Role not found');
        }

        if (existing.is_system) {
          throw new ForbiddenException('System roles cannot be modified');
        }

        const updated = await tx.roles.update({
          where: { id },
          data: roleData,
        });

        // SYNC PROJECTS
        if (projectIds !== undefined) {
            if(!updated.tenant_id){
                throw new BadRequestException('Tenant ID required');
            }
          await this.validateProjects(tx, updated.tenant_id, projectIds);

          const current = await tx.roleProject.findMany({
            where: { role_id: id },
          });

          const currentIds = current.map((c) => c.project_id);

          const toAdd = projectIds.filter((p) => !currentIds.includes(p));
          const toRemove = currentIds.filter((p) => !projectIds.includes(p));

          if (toAdd.length) {
            await tx.roleProject.createMany({
              data: toAdd.map((projectId) => ({
                role_id: id,
                project_id: projectId,
              })),
              skipDuplicates: true,
            });
          }

          if (toRemove.length) {
            await tx.roleProject.deleteMany({
              where: {
                role_id: id,
                project_id: { in: toRemove },
              },
            });
          }
        }

        return updated;
      });
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // DELETE (HARD DELETE)
  async remove(id: number) {
    try {
      const role = await this.prisma.roles.findUnique({
        where: { id },
      });

      if (!role) {
        throw new NotFoundException('Role not found');
      }

      if (role.is_system) {
        throw new ForbiddenException('System roles cannot be deleted');
      }

      return await this.prisma.roles.delete({
        where: { id },
      });
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // VALIDATION
  private async validateProjects(
    tx: Prisma.TransactionClient,
    tenantId: number,
    projectIds: number[],
  ) {
    if (!tenantId) {
      throw new BadRequestException('Tenant ID required');
    }

    const projects = await tx.tenantProject.findMany({
      where: { id: { in: projectIds } },
    });

    if (projects.length !== projectIds.length) {
      throw new BadRequestException('Invalid project IDs');
    }

    const invalid = projects.find((p) => p.tenant_id !== tenantId);

    if (invalid) {
      throw new BadRequestException(
        'Cross-tenant project assignment not allowed',
      );
    }
  }

  // ERROR HANDLER
  private handleError(error: any): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Duplicate role');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Record not found');
      }
      throw new BadRequestException(error.message);
    }

    if (
      error instanceof NotFoundException ||
      error instanceof ConflictException ||
      error instanceof BadRequestException ||
      error instanceof ForbiddenException
    ) {
      throw error;
    }

    throw new InternalServerErrorException('Something went wrong');
  }
}