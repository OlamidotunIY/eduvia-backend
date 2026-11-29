import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApplicationSubjectDTO } from '../get-teacher-applications/get-teacher-applications.dto';

export class MyTeacherApplicationDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  orgName!: string;

  @ApiProperty()
  orgSlug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  orgLogoUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  orgCountry!: string | null;

  @ApiProperty({ type: [String] })
  appliedSubjects!: string[];

  @ApiProperty({ type: () => [ApplicationSubjectDTO] })
  appliedSubjectDetails!: ApplicationSubjectDTO[];

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  coverLetter!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  qualifications!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
