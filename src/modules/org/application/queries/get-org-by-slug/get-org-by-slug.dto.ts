import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrganizationFaqItemDTO } from '../../../presentation/dto/update-organization.dto';

export class OrganizationPublicProfileDTO {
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

  @ApiProperty({ type: () => [OrganizationFaqItemDTO] })
  marketplaceFaqs!: OrganizationFaqItemDTO[];

  @ApiPropertyOptional({ type: String, nullable: true })
  websiteUrl!: string | null;

  @ApiProperty()
  contactEmail!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  publicContactEmail!: string | null;

  @ApiProperty()
  country!: string;

  @ApiProperty({ type: [String] })
  supportedCountries!: string[];

  @ApiProperty({ type: [String] })
  supportedJurisdictions!: string[];

  @ApiProperty()
  timezone!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  marketplaceListed!: boolean;

  @ApiProperty()
  acceptingTeachers!: boolean;
}
