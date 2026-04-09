import { IsInt, IsEnum, IsString, IsOptional, IsBoolean } from 'class-validator';
import { ScopeType } from '@prisma/client';
import { Type } from 'class-transformer';

export class UpdateUserManagementScopeDto {
  @IsInt()
  @Type(() => Number)
  @IsOptional()
  assignment_id?: number;

  @IsEnum(ScopeType)
  @IsOptional()
  scope_type?: ScopeType;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  scope_id?: number;

  @IsString()
  @IsOptional()
  scope_label?: string;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  tenant_id?: number;

  @IsInt()
  @Type(() => Number)
  @IsOptional()
  project_id?: number;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}
