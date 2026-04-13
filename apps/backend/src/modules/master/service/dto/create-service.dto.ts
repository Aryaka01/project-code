import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsDateString,
  IsNumber,
  IsObject,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

export enum ServiceStatusLocal {

  Integrated = 'Integrated',

  Onboarded = 'Onboarded',

  INTEGRATED = 'INTEGRATED',

  ONBOARDED = 'ONBOARDED',

}
export enum FormType {

  APPLICANT = 'Applicant',

  DEPARTMENT = 'Department',

}

// module_name object from frontend

class ModuleNameDto {

  @IsOptional()
  @IsString()
  en?: string;

  @IsOptional()
  @IsString()
  hi?: string;

  @IsOptional()
  @IsString()
  bn?: string;

}

export class CreateServiceDto {

  // @IsOptional()
  // @IsString()
  // service_id?: string;

  @IsOptional()
  @IsNumber()
  department_id?: number;

  @IsOptional()
  @IsNumber()
  issuer_id?: number;

  @IsOptional()
  service_level?: any;

  @IsOptional()
  @IsString()
  comments?: string;

  // OLD frontend fields

  @IsOptional()
  @IsString()
  service_name?: string;

  @IsOptional()
  @IsString()
  nameInHindi?: string;

  @IsOptional()
  @IsString()
  sub_department?: string;

  @IsOptional()
  @IsString()
  act_name?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ModuleNameDto)
  module_name?: ModuleNameDto;

  @IsOptional()
  @IsEnum(FormType)
  form_type?: FormType;

  @IsOptional()
  @IsString()
  srs_module_id?: string;

  @IsOptional()
  @IsEnum(ServiceStatusLocal)
  service_status?: ServiceStatusLocal;

  @IsOptional()
  @IsDateString()
  service_go_live_date?: string;

  @IsOptional()
  @IsDateString()
  service_end_date?: string;

  @IsOptional()
  @IsDateString()
  module_go_live_date?: string;

  @IsOptional()
  @IsDateString()
  module_valid_till?: string;

  @IsOptional()
  @IsBoolean()
  is_in_SWCS_act?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  tenantId?: number;

  @IsOptional()
  @IsNumber()
  projectId?: number;

}
