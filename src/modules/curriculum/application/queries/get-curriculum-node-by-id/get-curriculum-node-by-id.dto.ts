import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CurriculumNodeChildSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  code!: string | null;

  @ApiProperty()
  nodeType!: string;

  @ApiProperty()
  isLeaf!: boolean;
}

export class CurriculumNodeDetailDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  curriculumId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  parentNodeId!: string | null;

  @ApiProperty()
  nodeType!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  code!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  gradeLevel!: string | null;

  @ApiProperty()
  depth!: number;

  @ApiProperty()
  path!: string;

  @ApiProperty()
  isLeaf!: boolean;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: [CurriculumNodeChildSummaryDto] })
  children!: CurriculumNodeChildSummaryDto[];
}
