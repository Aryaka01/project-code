import { Module } from '@nestjs/common';
import { RolePermissionController } from './role-permission.controller';
import { RolePermissionService } from './role-permission.service';
import { PrismaService } from 'src/modules/database/prisma.service';

@Module({
  controllers: [RolePermissionController],
  providers: [RolePermissionService, PrismaService],
})
export class RolePermissionModule {}
