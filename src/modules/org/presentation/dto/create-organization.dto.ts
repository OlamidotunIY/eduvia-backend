import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class CreateOrganizationDTO {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty()
  @IsString()
  slug!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty()
  @IsEmail()
  contactEmail!: string;

  @ApiProperty()
  @IsString()
  @Length(2, 2)
  country!: string;

  @ApiProperty()
  @IsString()
  timezone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logoUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  websiteUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Whether to immediately list the academy on the public marketplace.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  marketplaceListed?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the academy is open for teacher applications.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  acceptingTeachers?: boolean;
}
