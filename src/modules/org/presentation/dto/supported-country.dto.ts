import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';

export class SupportedJurisdictionDTO {
  @ApiProperty({ example: 'CA-ON', description: 'Jurisdiction code backed by an active CurriculumProfile' })
  code!: string;

  @ApiProperty({ example: 'Ontario' })
  name!: string;

  @ApiProperty({ example: 'CA' })
  countryCode!: string;

  @ApiProperty({ example: 3, description: 'Number of active curriculum profiles in this jurisdiction' })
  activeProfileCount!: number;
}

export class SupportedCountryDTO {
  @ApiProperty({ example: 'CA', description: 'ISO 3166-1 alpha-2 country code' })
  code!: string;

  @ApiProperty({ example: 'Canada' })
  name!: string;

  @ApiProperty({ example: 'North America' })
  region!: string;

  @ApiProperty({ example: 'CAD' })
  currency!: string;

  @ApiProperty({
    example: false,
    description: 'True when the country has exactly one active curriculum jurisdiction and should auto-select',
  })
  singleRegion!: boolean;

  @ApiProperty({ type: () => [SupportedJurisdictionDTO] })
  jurisdictions!: SupportedJurisdictionDTO[];
}

export class RequestShowcaseUploadUrlDTO {
  @ApiProperty({ example: 'jpg', enum: ['jpg', 'jpeg', 'png', 'webp'] })
  @IsString()
  @IsIn(['jpg', 'jpeg', 'png', 'webp'])
  fileExtension!: string;

  @ApiProperty({
    example: 'image/jpeg',
    enum: ['image/jpeg', 'image/png', 'image/webp'],
  })
  @IsString()
  @IsIn(['image/jpeg', 'image/png', 'image/webp'])
  contentType!: string;
}

export class ShowcaseUploadUrlResponseDTO {
  @ApiProperty()
  uploadUrl!: string;

  @ApiProperty()
  fileKey!: string;

  @ApiProperty()
  downloadUrl!: string;

  @ApiProperty()
  expiresAt!: Date;

  @ApiProperty({
    description:
      'True when live Firebase Storage signed PUT credentials are configured; false in local fallback mode.',
  })
  isConfigured!: boolean;
}
