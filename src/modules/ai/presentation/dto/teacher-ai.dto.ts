import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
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

export class UiContextSnapshotDto {
  @ApiPropertyOptional({ example: 'board.workspace' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  currentViewId?: string;

  @ApiPropertyOptional({ example: '/organizations/org-1/lessons/les-1/board' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  currentRoute?: string;

  @ApiPropertyOptional({
    example: { classroomId: 'cls-1', lessonId: 'les-1', boardId: 'brd-1' },
  })
  @IsOptional()
  @IsObject()
  activeEntityIds?: Record<string, string>;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedBoardObjectIds?: string[];

  @ApiPropertyOptional({ example: { x: 0, y: 0, zoom: 1 } })
  @IsOptional()
  @IsObject()
  viewport?: Record<string, number>;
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

  @ApiPropertyOptional({ type: UiContextSnapshotDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => UiContextSnapshotDto)
  uiContext?: UiContextSnapshotDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  retryMessageId?: string;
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

export class ResumeTeacherAiTurnRequestDto {
  @ApiProperty({ enum: ['approve', 'edit', 'reject'] })
  @IsString()
  @IsNotEmpty()
  decision: 'approve' | 'edit' | 'reject';

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  editedArguments?: Record<string, any>;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  feedback?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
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

export class SendTeacherVoiceTurnRequestDto {
  @ApiProperty({ description: 'Base64-encoded teacher audio clip' })
  @IsString()
  @IsNotEmpty()
  audioBase64: string;

  @ApiPropertyOptional({ default: 'audio/webm' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  audioMimeType?: string;

  @ApiPropertyOptional({ default: 'utterance.webm' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  filename?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  synthesizeAudio?: boolean;

  @ApiPropertyOptional({ default: 'alloy' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  voiceName?: string;

  @ApiPropertyOptional({ type: UiContextSnapshotDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => UiContextSnapshotDto)
  uiContext?: UiContextSnapshotDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  retryMessageId?: string;
}
