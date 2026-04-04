import { IsString, IsOptional, IsBoolean, IsInt, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateMasterDefinitionDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  abbr?: string;

  // code is system-generated — do not pass from client

  @IsOptional()
  @IsString()
  parent_code?: string;

  @IsOptional()
  @IsInt()
  tenant_id?: number;

  @IsOptional()
  @IsInt()
  project_id?: number;

  @IsOptional()
  @IsInt()
  department_id?: number;

  @IsOptional()
  @IsInt()
  sub_department_id?: number;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  json_definition?: any;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateMasterDefinitionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  abbr?: string;

  @IsOptional()
  @IsString()
  parent_code?: string;

  @IsOptional()
  @IsInt()
  tenant_id?: number;

  @IsOptional()
  @IsInt()
  project_id?: number;

  @IsOptional()
  @IsInt()
  department_id?: number;

  @IsOptional()
  @IsInt()
  sub_department_id?: number;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  json_definition?: any;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
