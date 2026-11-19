import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AiProvider } from '../../domain';

export class CurriculumNodeRefDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  depth?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gradeLevel?: string;
}

export class CurriculumProfileRefDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authority?: string;
}

export class ExistingQuestionStemDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  stem: string;
}

export class GenerateQuestionsRequestDto {
  @ApiPropertyOptional({ description: 'Organization ID when not sent via header or query' })
  @IsOptional()
  @IsString()
  orgId?: string;

  @ApiProperty({ type: CurriculumNodeRefDto })
  @ValidateNested()
  @Type(() => CurriculumNodeRefDto)
  curriculumNode: CurriculumNodeRefDto;

  @ApiProperty({ type: CurriculumProfileRefDto })
  @ValidateNested()
  @Type(() => CurriculumProfileRefDto)
  curriculumProfile: CurriculumProfileRefDto;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  questionType: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  difficultyLevel: number;

  @ApiProperty({ minimum: 1, maximum: 25 })
  @IsInt()
  @Min(1)
  @Max(25)
  count: number;

  @ApiPropertyOptional({ type: [ExistingQuestionStemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExistingQuestionStemDto)
  existingQuestions?: ExistingQuestionStemDto[];

  @ApiPropertyOptional({ enum: AiProvider })
  @IsOptional()
  @IsEnum(AiProvider)
  provider?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;
}
