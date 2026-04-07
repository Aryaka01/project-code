import { IsString, IsOptional, IsBoolean, IsInt, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';

const toInt = ({ value }: { value: any }) =>
  value === null || value === undefined ? undefined : Number(value);

export class CreateMasterDefinitionDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  display_order?: number;

  @Transform(toInt)
  @IsInt()
  tenant_id: number;

  @Transform(toInt)
  @IsInt()
  project_id: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  department_id?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  sub_department_id?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsString()
  parent_master_code?: string | null;
}

export class UpdateMasterDefinitionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  display_order?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  tenant_id?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  project_id?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  department_id?: number;

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  sub_department_id?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsString()
  parent_master_code?: string | null;
}
