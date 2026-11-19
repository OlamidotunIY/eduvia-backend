import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AiProvider } from '../../domain';

export class StudentRefDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gradeLevel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  countryCode?: string;
}

export class CurriculumRefDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  shortCode?: string;
}

export class MasteryNodeItemDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  nodeName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  nodeCode: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  masteryLevel: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  assessmentCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  lastAssessedAt?: Date | string;
}

export class RecentLessonItemDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  topicsCovered: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  scorePercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  teacherNarrative?: string;
}

export class GenerateNextLessonSuggestionRequestDto {
  @ApiPropertyOptional({ description: 'Organization ID when not sent via header or query' })
  @IsOptional()
  @IsString()
  orgId?: string;

  @ApiProperty({ type: StudentRefDto })
  @ValidateNested()
  @Type(() => StudentRefDto)
  student: StudentRefDto;

  @ApiProperty({ type: CurriculumRefDto })
  @ValidateNested()
  @Type(() => CurriculumRefDto)
  curriculum: CurriculumRefDto;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ type: [MasteryNodeItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MasteryNodeItemDto)
  masteryGraph: MasteryNodeItemDto[];

  @ApiPropertyOptional({ type: [RecentLessonItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecentLessonItemDto)
  recentLessons?: RecentLessonItemDto[];

  @ApiPropertyOptional({ enum: AiProvider })
  @IsOptional()
  @IsEnum(AiProvider)
  provider?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;
}
