import { user_type } from '@prisma/client';
import {
    IsString,
    IsOptional,
    IsBoolean,
    IsInt,
    IsEmail,
    IsEnum,
} from 'class-validator';

export class CreateUserDto{

    @IsEmail()
    email !: string;

    @IsString()
    password !: string;

    @IsOptional()
    @IsEnum(user_type)
    user_type ?: user_type;

    @IsOptional()
    @IsInt()
    role_id ?: number | null;

    @IsOptional()
    @IsInt()
    tenant_id ?: number | null;

    @IsOptional()
    @IsInt()
    project_id ?: number | null;

    @IsOptional()
    @IsInt()
    department_id ?: number | null;

    @IsOptional()
    @IsInt()
    sub_department_id ?: number;

    @IsOptional()
    @IsBoolean()
    is_active ?: boolean;

    @IsOptional()
    @IsInt()
    is_email_verified ?: number;  // 0 or 1


    // if user_type = INVESTOR 
    @IsOptional()
    @IsString()
    first_name ?: string;

    @IsOptional()
    @IsString()
    last_name ?: string;
    
    // if user_type = DEPARTMENT 
    @IsOptional()
    @IsString()
    full_name ?: string;

    @IsOptional()
    @IsInt()
    dept_id ?: number;
}