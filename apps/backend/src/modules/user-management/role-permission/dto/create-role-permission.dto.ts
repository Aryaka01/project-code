import { IsInt, IsEnum, IsOptional } from 'class-validator';
import { PermissionEffect } from '@prisma/client';

export class CreateRolePermissionDto {
    @IsInt()

    role_id!: number;



    @IsInt()
    permission_id!: number;

    @IsOptional()
    @IsEnum(PermissionEffect)
    effect?: PermissionEffect; // ALLOW / DENY
}