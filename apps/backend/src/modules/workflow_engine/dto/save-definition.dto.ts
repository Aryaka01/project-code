import { IsBoolean, IsInt, IsObject, IsOptional, IsString } from 'class-validator';

export class SaveDefinitionDto {
  @IsString()
  service_id: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsInt()
  version?: number;

  @IsObject()
  config_json: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
