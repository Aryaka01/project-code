import { IsInt, IsOptional, IsString } from 'class-validator';

export class StartWorkflowDto {
  @IsInt()
  application_id: number;

  @IsInt()
  definition_id: number;

  @IsOptional()
  @IsInt()
  role_id?: number;

  @IsOptional()
  @IsInt()
  assigned_user_id?: number;
}

export class ExecuteActionDto {
  @IsInt()
  tracking_id: number;

  @IsString()
  action: string;

  @IsOptional()
  @IsString()
  remarks?: string;

  @IsOptional()
  @IsInt()
  next_user_id?: number;

  @IsOptional()
  @IsInt()
  actor_user_id?: number;

  @IsOptional()
  @IsInt()
  actor_role_id?: number;
}
