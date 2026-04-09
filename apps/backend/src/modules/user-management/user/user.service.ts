import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { CreateUserDto } from './dto/createUser.dto';
import { UpdateUserDto } from './dto/updateUser.dto';

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}

  // ---------------- CREATE ----------------
  async create(dto: CreateUserDto) {
    try {
      // check duplicate email
      const existing = await this.prisma.users.findFirst({
        where: { email: dto.email },
      });

      if (existing) {
        throw new ConflictException('Email already exists');
      }

      // validate project
      if (dto.project_id) {
        const project = await this.prisma.tenantProject.findUnique({
          where: { id: dto.project_id },
        });

        if (!project) {
          throw new BadRequestException('Invalid project');
        }

        if (
          dto.tenant_id !== undefined &&
          dto.tenant_id !== null &&
          project.tenant_id !== dto.tenant_id
        ) {
          throw new BadRequestException(
            'Project does not belong to tenant',
          );
        }
      }

      // validate role
      if (dto.role_id) {
        const role = await this.prisma.roles.findUnique({
          where: { id: dto.role_id },
        });

        if (!role) {
          throw new BadRequestException('Invalid role');
        }
      }

      // hash password
      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(dto.password, salt);

      return await this.prisma.users.create({
        data: {
          email: dto.email,
          password_hash,
          salt,
          password_algo: 'bcrypt',
          user_type: dto.user_type,
          role_id: dto.role_id ?? null,
          tenant_id: dto.tenant_id ?? null,
          project_id: dto.project_id ?? null,
          is_active: dto.is_active ?? true,
          is_email_verified: dto.is_email_verified ?? 0,
        },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  // ---------------- GET ALL ----------------
  async findAll() {
    try {
      return await this.prisma.users.findMany({
        include: {
          role: true,
          tenant: true,
          project: true,
        },
        orderBy: { created_at: 'desc' },
      });
    } catch {
      throw new InternalServerErrorException('Failed to fetch users');
    }
  }

  // ---------------- GET ONE ----------------
  async findOne(id: number) {
    try {
      const user = await this.prisma.users.findUnique({
        where: { id },
        include: {
          role: true,
          tenant: true,
          project: true,
        },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      return user;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to fetch user');
    }
  }

  // ---------------- UPDATE ----------------
  async update(id: number, dto: UpdateUserDto) {
    try {
      const existing = await this.prisma.users.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException('User not found');
      }

      let password_hash = existing.password_hash;
      let salt = existing.salt;

      // update password if provided
      if (dto.password) {
        salt = await bcrypt.genSalt(10);
        password_hash = await bcrypt.hash(dto.password, salt);
      }

      return await this.prisma.users.update({
        where: { id },
        data: {
          ...dto,
          password_hash,
          salt,
        },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  // ---------------- DELETE ----------------
  async remove(id: number) {
    try {
      const user = await this.prisma.users.findUnique({
        where: { id },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      return await this.prisma.users.delete({
        where: { id },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  // ---------------- ERROR HANDLER ----------------
  private handleError(error: any): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Duplicate record');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Record not found');
      }
      throw new BadRequestException(error.message);
    }

    if (
      error instanceof NotFoundException ||
      error instanceof ConflictException ||
      error instanceof BadRequestException
    ) {
      throw error;
    }

    throw new InternalServerErrorException('Something went wrong');
  }
}