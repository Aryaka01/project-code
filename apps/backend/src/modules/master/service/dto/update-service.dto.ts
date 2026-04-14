import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsDateString,
  IsNumber,
  IsArray,
  IsObject,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import { ServiceStatusLocal } from './create-service.dto';


// module_name object coming from frontend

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


export class UpdateServiceDto {

  @IsOptional()
  @IsString()
  service_id?: string;

  @IsOptional()
  @IsNumber()
  department_id?: number;

  @IsOptional()
  @IsNumber()
  issuer_id?: number;

  @IsOptional()
  @IsNumber()
  swcs_service_id?: number;

  @IsOptional()
  @IsString()
  service_level?: string;

  @IsOptional()
  @IsString()
  document_checklist?: string;

  @IsOptional()
  @IsArray()
  document_checklist_mapping?: any[];

  @IsOptional()
  @IsArray()
  document_type_mapping?: any[];

  @IsOptional()
  @IsArray()
  document_checkpoint_mapping?: any[];


  @IsOptional()
  dms?: any;


  @IsOptional()
  @IsString()
  comments?: string;


  // OLD frontend fields (still coming from UI)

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
  @IsString()
  srs_module_id?: string;


  @IsOptional()
  @IsBoolean()
  is_in_SWCS_act?: boolean;

  @IsOptional()
  @IsBoolean()
  is_integrated_with_dms?: boolean;

  @IsOptional()
  @IsEnum(ServiceStatusLocal)
  service_status?: ServiceStatusLocal;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  user_agent?: string;

  @IsOptional()
  @IsString()
  ipaddress?: string;


  // frontend still sends these

  @IsOptional()
  @IsDateString()
  service_go_live_date?: string;

  @IsOptional()
  @IsDateString()
  service_end_date?: string;


  // new business fields (frontend already sends)

  @IsOptional()
  @IsDateString()
  module_go_live_date?: string;


  @IsOptional()
  @IsDateString()
  module_valid_till?: string;


  @IsOptional()
  @IsNumber()
  issuerbyId?: number;

  @IsOptional()
  @IsNumber()
  tenantId?: number;

  @IsOptional()
  @IsNumber()
  projectId?: number;

}
