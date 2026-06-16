import { IsNotEmpty, IsString, IsNumber, IsObject, IsOptional } from 'class-validator';

export class SubmitApplicationDto {
  @IsNotEmpty()
  @IsString()
  serviceId: string = '';

  @IsNotEmpty()
  @IsNumber()
  formTypeId: number = 0;

  @IsNotEmpty()
  @IsObject()
  formData: Record<string, any> = {};

  @IsOptional()
  @IsString()
  cafId?: string;

  @IsOptional()
  @IsNumber()
  submissionId?: number;
}

export class DraftApplicationDto {
  @IsNotEmpty()
  @IsString()
  serviceId: string = '';

  @IsNotEmpty()
  @IsNumber()
  formTypeId: number = 0;

  @IsOptional()
  @IsString()
  cafId?: string;
}

export class SaveProgressDto {
  @IsNotEmpty()
  @IsString()
  serviceId: string = '';

  @IsNotEmpty()
  @IsNumber()
  formTypeId: number = 0;

  @IsNotEmpty()
  @IsObject()
  formData: Record<string, any> = {};

  @IsOptional()
  @IsString()
  cafId?: string;

  @IsOptional()
  @IsNumber()
  submissionId?: number;

  @IsOptional()
  @IsNumber()
  currentStep?: number;

  @IsOptional()
  @IsString()
  renewalStartDate?: string;

  @IsOptional()
  @IsString()
  renewalEndDate?: string;
}

export class FinalSubmitDto {
  @IsNotEmpty()
  @IsString()
  serviceId: string = '';

  @IsNotEmpty()
  @IsNumber()
  formTypeId: number = 0;

  @IsNotEmpty()
  @IsNumber()
  submissionId: number = 0;

  @IsOptional()
  @IsString()
  renewalStartDate?: string;

  @IsOptional()
  @IsString()
  renewalEndDate?: string;

  @IsOptional()
  @IsNumber()
  originalSubmissionId?: number;
}

export class RenewalRequestDto {
  @IsNotEmpty()
  @IsNumber()
  submissionId: number = 0;

  @IsNotEmpty()
  @IsString()
  serviceId: string = '';

  @IsNotEmpty()
  @IsString()
  userDecision: string = '';
}
