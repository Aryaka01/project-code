import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateFormMappingDto {
  @IsInt()
  @Min(1)
  formTypeId!: number;

  @IsString()
  formName!: string;

  @IsString()
  formCode!: string;

  @IsOptional()
  @IsString()
  formVersion?: string;

  @IsOptional()
  @IsInt()
  tenant_id?: number;

  @IsOptional()
  @IsInt()
  project_id?: number;

  @IsOptional()
  @IsInt()
  role_id?: number;
}