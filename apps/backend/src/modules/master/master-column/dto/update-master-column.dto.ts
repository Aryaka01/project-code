import { IsBoolean, IsEnum, IsInt, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { MasterColumnDataType } from '@prisma/client';

export class UpdateMasterColumnDto {
  @IsOptional() @IsString() @MaxLength(100) column_label?: string;
  @IsOptional() @IsEnum(MasterColumnDataType) data_type?: MasterColumnDataType;
  @IsOptional() @IsBoolean() is_required?: boolean;
  @IsOptional() @IsBoolean() is_unique?: boolean;
  @IsOptional() @IsBoolean() is_searchable?: boolean;
  @IsOptional() @IsBoolean() is_listable?: boolean;
  @IsOptional() @IsBoolean() is_filterable?: boolean;
  @IsOptional() @IsInt() display_order?: number;
  @IsOptional() @IsObject() options?: Record<string, any>;
  @IsOptional() @IsObject() validation?: Record<string, any>;
  @IsOptional() @IsString() @MaxLength(255) default_value?: string;
  @IsOptional() @IsString() @MaxLength(255) placeholder?: string;
}

