import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MarketplaceSubjectDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;
}

export class MarketplaceStartingPriceDTO {
  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  billingInterval!: string;

  @ApiProperty()
  lessonsPerInterval!: number;
}

export class MarketplacePlanSummaryDTO {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  subjectId!: string | null;

  @ApiProperty()
  appliesToAllSubjects!: boolean;

  @ApiProperty({ type: [String] })
  subjectIds!: string[];

  @ApiProperty()
  subjectName!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  priceAmount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  billingInterval!: string;

  @ApiProperty()
  lessonsPerWeek!: number;

  @ApiProperty()
  lessonsPerInterval!: number;

  @ApiProperty()
  pricePerLesson!: number;

  @ApiProperty({ enum: ['group', 'one_on_one'] })
  defaultFormat!: string;

  @ApiProperty()
  allowOneOnOneUpgrade!: boolean;

  @ApiProperty()
  oneOnOneUpgradeAmount!: number;

  @ApiProperty()
  allowExtraLessons!: boolean;

  @ApiProperty()
  maxExtraLessonsPerWeek!: number;
}

export class MarketplaceOrganizationDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  coverImageUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  websiteUrl!: string | null;

  @ApiProperty()
  country!: string;

  @ApiProperty({ type: [String] })
  supportedCountries!: string[];

  @ApiProperty()
  timezone!: string;

  @ApiProperty()
  acceptingTeachers!: boolean;

  @ApiPropertyOptional({ type: [String] })
  acceptingTeachersFor?: string[];

  @ApiPropertyOptional({ type: () => [MarketplaceSubjectDTO] })
  subjects?: MarketplaceSubjectDTO[];

  @ApiPropertyOptional()
  teacherCount?: number;

  @ApiPropertyOptional()
  studentCount?: number;

  @ApiPropertyOptional()
  activePlansCount?: number;

  @ApiPropertyOptional({ type: () => MarketplaceStartingPriceDTO, nullable: true })
  startingPrice?: MarketplaceStartingPriceDTO | null;
}

export class MarketplaceFaqDTO {
  @ApiProperty()
  question!: string;

  @ApiProperty()
  answer!: string;
}

export class MarketplaceTeacherAccomplishmentDTO {
  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  issuer?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  year?: string | null;
}

export class MarketplaceTeacherCareerStatsDTO {
  @ApiProperty()
  completedLessonsCount!: number;

  @ApiProperty()
  teachingHours!: number;

  @ApiProperty()
  studentsTaughtCount!: number;

  @ApiProperty()
  academiesCount!: number;

  @ApiProperty()
  reportsSubmittedCount!: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  averageRating!: number | null;
}

export class MarketplaceTeacherAffiliatedAcademyDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl!: string | null;

  @ApiProperty()
  country!: string;

  @ApiProperty()
  role!: string;
}

export class MarketplaceTeacherProfileDTO {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  fullName!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  avatarUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  headline!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty()
  qualification!: string;

  @ApiProperty()
  yearOfExperience!: number;

  @ApiProperty({ type: [String] })
  subjects!: string[];

  @ApiProperty({ type: () => [MarketplaceTeacherAccomplishmentDTO] })
  accomplishments!: MarketplaceTeacherAccomplishmentDTO[];

  @ApiProperty({ type: () => MarketplaceTeacherCareerStatsDTO })
  careerStats!: MarketplaceTeacherCareerStatsDTO;

  @ApiProperty({ type: () => [MarketplaceTeacherAffiliatedAcademyDTO] })
  affiliations!: MarketplaceTeacherAffiliatedAcademyDTO[];

  @ApiProperty()
  memberSince!: string;
}

export class MarketplaceOrganizationDetailDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  coverImageUrl!: string | null;

  @ApiProperty({ type: () => [MarketplaceFaqDTO] })
  marketplaceFaqs!: MarketplaceFaqDTO[];

  @ApiPropertyOptional({ type: String, nullable: true })
  websiteUrl!: string | null;

  @ApiProperty()
  country!: string;

  @ApiProperty({ type: [String] })
  supportedCountries!: string[];

  @ApiProperty()
  timezone!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  marketplaceListed!: boolean;

  @ApiProperty()
  acceptingTeachers!: boolean;

  @ApiProperty({ type: [String] })
  acceptingTeachersFor!: string[];

  @ApiProperty({ type: () => [MarketplaceSubjectDTO] })
  subjects!: MarketplaceSubjectDTO[];

  @ApiProperty({ type: () => [MarketplacePlanSummaryDTO] })
  plans!: MarketplacePlanSummaryDTO[];

  @ApiProperty()
  teacherCount!: number;

  @ApiProperty()
  studentCount!: number;

  @ApiProperty()
  activeClassroomCount!: number;

  @ApiPropertyOptional({
    type: () => MarketplaceTeacherProfileDTO,
    nullable: true,
  })
  founder?: MarketplaceTeacherProfileDTO | null;

  @ApiPropertyOptional({ type: () => [MarketplaceTeacherProfileDTO] })
  teachers?: MarketplaceTeacherProfileDTO[];
}
