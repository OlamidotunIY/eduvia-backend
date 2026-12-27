import { ApiProperty } from '@nestjs/swagger';

export class OrganizationPolicyResponseDTO {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty({ example: 24 })
  minimumBookingNoticeHours!: number;

  @ApiProperty({ example: 48 })
  cancellationWindowHours!: number;

  @ApiProperty({ example: 15 })
  noShowWaitMinutes!: number;

  @ApiProperty({ example: true })
  autoRescheduleOnNoShow!: boolean;

  @ApiProperty({ example: false })
  lessonPlanRequired!: boolean;

  @ApiProperty({ example: 24 })
  reportRequiredWithinHours!: number;
}
