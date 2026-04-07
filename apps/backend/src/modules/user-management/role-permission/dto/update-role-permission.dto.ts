import { IsEnum, IsOptional } from 'class-validator';
import { PermissionEffect } from '@prisma/client';

export class UpdateRolePermissionDto {
  @IsOptional()
  @IsEnum(PermissionEffect)
  effect?: PermissionEffect; // change ALLOW ↔ DENY
}
