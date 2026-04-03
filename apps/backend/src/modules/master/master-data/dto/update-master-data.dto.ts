import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class UpdateMasterDataDto {
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

