import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrganizationInvitationPreviewOrgDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  slug!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl!: string | null;
}

export class OrganizationInvitationPreviewDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty()
  inviteeEmail!: string;

  @ApiProperty()
  inviteeEmailMasked!: string;

  @ApiProperty()
  role!: string;

  @ApiProperty({ type: [String] })
  subjects!: string[];

  @ApiProperty()
  accountExists!: boolean;

  @ApiProperty({ type: () => OrganizationInvitationPreviewOrgDTO })
  organization!: OrganizationInvitationPreviewOrgDTO;

  @ApiPropertyOptional({ type: String, nullable: true })
  inviterName!: string | null;
}
