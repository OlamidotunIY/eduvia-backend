import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const MAX_UNIVERSAL_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export class CreateUploadUrlDto {
  @IsString()
  filename!: string;

  @IsString()
  contentType!: string;

  @IsOptional()
  @IsString()
  folder?: string;

  @IsOptional()
  @IsString()
  orgId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_UNIVERSAL_UPLOAD_BYTES)
  sizeBytes?: number;
}
