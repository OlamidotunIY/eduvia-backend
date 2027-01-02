import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class OrganizationFaqItemDTO {
  @ApiProperty()
  @IsString()
  question!: string;

  @ApiProperty()
  @IsString()
  answer!: string;
}

export class UpdateOrganizationDTO {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({
    description: '16:9 showcase cover image URL or compressed base64 data URI',
  })
  @IsOptional()
  @IsString()
  coverImageUrl?: string | null;

  @ApiPropertyOptional({ type: () => [OrganizationFaqItemDTO] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrganizationFaqItemDTO)
  marketplaceFaqs?: OrganizationFaqItemDTO[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  websiteUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Organization public contact email shown on marketplace listings',
  })
  @IsOptional()
  @IsEmail()
  publicContactEmail?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'ISO alpha-2 country codes from which this organization accepts students',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  supportedCountries?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Active curriculum jurisdiction codes supported by this organization (e.g. CA-ON, CA-AB, GB-ENG)',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  supportedJurisdictions?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  timezone?: string;
}
