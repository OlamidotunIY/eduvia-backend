import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdatePolicyDTO {
  @ApiPropertyOptional({ minimum: 0, maximum: 168 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(168)
  minimumBookingNoticeHours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 336 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(336)
  cancellationWindowHours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  noShowWaitMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoRescheduleOnNoShow?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  lessonPlanRequired?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 168 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  reportRequiredWithinHours?: number;
}
