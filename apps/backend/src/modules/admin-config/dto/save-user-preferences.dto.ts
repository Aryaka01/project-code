import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class FieldPreferenceDto {
  @IsString()
  @IsNotEmpty()
  fieldCode: string;

  @IsString()
  @IsNotEmpty()
  originalLabel: string;

  @IsString()
  @IsNotEmpty()
  customLabel: string;
}

export class UserFieldPreferencesDto {
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldPreferenceDto)
  fields: FieldPreferenceDto[];
}

export class SaveUserPreferencesDto {
  @Type(() => Number)
  @IsInt()
  roleId: number;

  @IsString()
  @IsNotEmpty()
  serviceId: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  userId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldPreferenceDto)
  fields: FieldPreferenceDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserFieldPreferencesDto)
  userPreferences?: UserFieldPreferencesDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  staticPreferences?: string[];
}
