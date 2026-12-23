import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrganizationMemberUserDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  image!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  avatarUrl?: string | null;

  @ApiProperty()
  status!: string;
}

export class OrganizationMemberDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  role!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  roleId!: string | null;

  @ApiProperty({ type: [String] })
  subjects!: string[];

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  joinedAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;

  @ApiPropertyOptional({ type: String, nullable: true })
  fullName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  firstName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  lastName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  image?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ type: () => OrganizationMemberUserDTO, nullable: true })
  user?: OrganizationMemberUserDTO | null;

  @ApiPropertyOptional()
  isInvitation?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  invitationId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  invitedAt?: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  expiresAt?: Date | null;
}
