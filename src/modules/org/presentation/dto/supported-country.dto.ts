import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';

export class SupportedCountryDTO {
  @ApiProperty({ example: 'CA', description: 'ISO 3166-1 alpha-2 country code' })
  code!: string;

  @ApiProperty({ example: 'Canada' })
  name!: string;

  @ApiProperty({ example: 'North America' })
  region!: string;

  @ApiProperty({ example: 'CAD' })
  currency!: string;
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
