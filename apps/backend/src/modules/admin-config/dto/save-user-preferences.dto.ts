import { IsArray, IsInt, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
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

export class SaveUserPreferencesDto {
  @IsInt()
  roleId: number;

  @IsString()
  @IsNotEmpty()
  serviceId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldPreferenceDto)
  fields: FieldPreferenceDto[];
}
