import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlatformSubjectDto {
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

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: Date;
}
