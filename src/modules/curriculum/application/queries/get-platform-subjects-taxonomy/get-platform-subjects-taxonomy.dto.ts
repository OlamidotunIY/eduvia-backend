import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlatformSubjectObjectiveDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  statement!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  bloomLevel!: string | null;

  @ApiProperty()
  displayOrder!: number;
}

export class PlatformSubjectSubtopicDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  levelBand!: string | null;

  @ApiProperty()
  displayOrder!: number;

  @ApiProperty({ type: [PlatformSubjectObjectiveDto] })
  objectives!: PlatformSubjectObjectiveDto[];
}

export class PlatformSubjectTopicDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  displayOrder!: number;

  @ApiProperty({ type: [PlatformSubjectSubtopicDto] })
  subtopics!: PlatformSubjectSubtopicDto[];
}

export class PlatformSubjectTaxonomyDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  shortCode!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  slug!: string | null;

  @ApiProperty()
  category!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  displayOrder!: number;

  @ApiProperty()
  featured!: boolean;

  @ApiProperty({ type: [PlatformSubjectTopicDto] })
  topics!: PlatformSubjectTopicDto[];
}
