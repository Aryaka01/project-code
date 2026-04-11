import { IsEnum, IsInt, IsOptional, IsString, IsBoolean } from 'class-validator';
import { ScopeType } from '@prisma/client';

export class CreateUserManagementScopeDto {
  @IsString()
  assignment_id: string;

  @IsEnum(ScopeType)
  scope_type: ScopeType;

  @IsInt()
  scope_id: number;

  @IsOptional()
  @IsString()
  scope_label?: string;

  @IsOptional()
  @IsInt()
  tenant_id?: number;

  @IsOptional()
  @IsInt()
  project_id?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
