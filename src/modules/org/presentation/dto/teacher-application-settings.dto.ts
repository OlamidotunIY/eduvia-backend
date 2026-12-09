import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

export class MarketplaceSetupStatusDTO {
  @ApiProperty()
  hasName!: boolean;

  @ApiProperty()
  hasDescription!: boolean;

  @ApiProperty()
  hasCoverImage!: boolean;

  @ApiProperty()
  activePlansCount!: number;

  @ApiProperty()
  activeSubjectsCount!: number;

  @ApiProperty()
  hiringSubjectsCount!: number;

  @ApiProperty()
  readyForStudentEnrollment!: boolean;

  @ApiProperty()
  readyForTeacherHiring!: boolean;
}

export class TeacherApplicationSettingsDTO {
  @ApiProperty()
  organizationId!: string;

  @ApiProperty()
  acceptingTeachers!: boolean;

  @ApiProperty()
  marketplaceListed!: boolean;

  @ApiProperty({ type: [String] })
  acceptingTeachersFor!: string[];

  @ApiProperty({ type: () => MarketplaceSetupStatusDTO })
  setupStatus!: MarketplaceSetupStatusDTO;
}

export class UpdateTeacherApplicationSettingsDTO {
  @ApiPropertyOptional({
    description: 'Whether the organization is currently accepting teacher applications.',
  })
  @IsOptional()
  @IsBoolean()
  acceptingTeachers?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the organization is listed on the public marketplace for student enrollment.',
  })
  @IsOptional()
  @IsBoolean()
  marketplaceListed?: boolean;

  @ApiPropertyOptional({
    description: 'Active organization subject IDs the academy is currently hiring teachers for.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  acceptingTeachersFor?: string[];
}
