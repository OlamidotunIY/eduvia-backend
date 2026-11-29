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

  @ApiProperty()
  subjectId!: string;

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
  lessonsPerInterval!: number;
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
}
