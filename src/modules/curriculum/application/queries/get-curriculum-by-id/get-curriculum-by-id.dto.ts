import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CurriculumProfileDetailDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  shortCode!: string;

  @ApiProperty()
  countryCode!: string;

  @ApiProperty()
  jurisdictionCode!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  authority!: string;

  @ApiProperty()
  isActive!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  version!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  sourceUrl!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
