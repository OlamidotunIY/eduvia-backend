import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  AiDelegationConstraints,
  AiDelegationMode,
  AiInputMode,
  AiKnowledgeDocType,
} from '../../domain';

export class CreateAiConversationRequestDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}

export class SendTeacherAiMessageRequestDto {
  @ApiProperty({ maxLength: 8000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8000)
  message: string;

  @ApiPropertyOptional({ enum: AiInputMode, default: AiInputMode.TEXT })
  @IsOptional()
  @IsEnum(AiInputMode)
  inputMode?: AiInputMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpsertTeacherAiPreferenceRequestDto {
  @ApiPropertyOptional({ example: 'concise' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  voiceEnabled?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  customNotes?: string | null;
}

export class RejectAiProposalRequestDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class UpsertAiDelegationPolicyRequestDto {
  @ApiProperty({ enum: AiDelegationMode })
  @IsEnum(AiDelegationMode)
  mode: AiDelegationMode;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsObject()
  constraints?: AiDelegationConstraints | null;
}

export class IngestKnowledgeDocumentRequestDto {
  @ApiProperty({ enum: AiKnowledgeDocType, default: AiKnowledgeDocType.ORG_POLICY })
  @IsEnum(AiKnowledgeDocType)
  docType: AiKnowledgeDocType;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiProperty({ maxLength: 512, example: 'org-policy://attendance-rules' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  sourceUri: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100000)
  content: string;
}
