import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsEmail,
  IsEnum,
  MinLength,
} from 'class-validator';

import { user_type } from '@prisma/client';

export class UpdateUserDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsEnum(user_type)
  user_type?: user_type;

  @IsOptional()
  @IsInt()
  role_id?: number | null;

  @IsOptional()
  @IsInt()
  tenant_id?: number | null;

  @IsOptional()
  @IsInt()
  project_id?: number | null;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  is_email_verified?: number;
}