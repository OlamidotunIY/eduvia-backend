import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { AiInputMode, AiMessageRole } from '../../domain';

export class InternalAppendAiMessageRequestDto {
  @IsEnum(AiMessageRole)
  role: AiMessageRole;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsOptional()
  @IsEnum(AiInputMode)
  inputMode?: AiInputMode;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsOptional()
  @IsString()
  summaryUpdate?: string;
}

export class InternalExecuteAiToolRequestDto {
  @IsString()
  @IsNotEmpty()
  toolName: string;

  @IsOptional()
  @IsObject()
  arguments?: Record<string, any>;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  proposalId?: string;
}

export class InternalProposeAiActionRequestDto {
  @IsString()
  @IsNotEmpty()
  toolName: string;

  @IsOptional()
  @IsObject()
  arguments?: Record<string, any>;

  @IsString()
  @IsNotEmpty()
  humanSummary: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
