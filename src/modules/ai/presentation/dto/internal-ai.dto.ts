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
