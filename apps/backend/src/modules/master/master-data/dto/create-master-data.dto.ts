import { IsBoolean, IsInt, IsObject, IsOptional } from 'class-validator';

export class CreateMasterDataDto {
  @IsInt()
  master_id: number;

  @IsOptional()
  @IsInt()
  tenant_id?: number;

  @IsObject()
  data: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
