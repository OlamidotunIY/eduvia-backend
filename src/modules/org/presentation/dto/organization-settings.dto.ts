import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class OrganizationSettingsCatalogOptionDTO {
  @ApiProperty()
  value!: string;

  @ApiProperty()
  label!: string;
}

export class OrganizationSettingsCatalogDTO {
  @ApiProperty({ type: [OrganizationSettingsCatalogOptionDTO] })
  lessonDurations!: OrganizationSettingsCatalogOptionDTO[];

  @ApiProperty({ type: [OrganizationSettingsCatalogOptionDTO] })
  bufferTimes!: OrganizationSettingsCatalogOptionDTO[];
}

export class OrganizationSettingsResponseDTO {
  @ApiProperty()
  orgId!: string;

  @ApiProperty({ example: 60 })
  defaultLessonDurationMins!: number;

  @ApiProperty({ example: 10 })
  lessonBufferMins!: number;

  @ApiProperty({ example: true })
  aiLessonNoteDrafting!: boolean;

  @ApiProperty({ example: false })
  autoRecordLiveLessons!: boolean;

  @ApiProperty({ example: false })
  instantStudentBooking!: boolean;

  @ApiProperty({ type: OrganizationSettingsCatalogDTO })
  catalog!: OrganizationSettingsCatalogDTO;
}

export class UpdateOrganizationSettingsDTO {
  @ApiPropertyOptional({ minimum: 15, maximum: 240 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(240)
  defaultLessonDurationMins?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  lessonBufferMins?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  aiLessonNoteDrafting?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoRecordLiveLessons?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  instantStudentBooking?: boolean;
}
