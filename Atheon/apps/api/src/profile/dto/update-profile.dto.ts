
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Validate,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';
import { AccountAvatarValidator } from './avatar.validator.js';

const ACTIVITY_LEVELS = [
  'SEDENTARY',
  'LIGHTLY_ACTIVE',
  'MODERATELY_ACTIVE',
  'VERY_ACTIVE',
  'EXTREMELY_ACTIVE',
] as const;

type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export class UpdateProfileDto {
  @ApiPropertyOptional({
    example: 'Aryan Singh',
    maxLength: 100,
    description: 'User display name',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  displayName?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.jpg',
    type: String,
    nullable: true,
    description: 'HTTPS avatar URL or inline JPEG (at most 256×256, 64 KiB). Send null to remove.',
  })
  @IsOptional()
  @Validate(AccountAvatarValidator)
  avatarUrl?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    example: '2002-05-15',
    nullable: true,
    description: 'Calendar date (YYYY-MM-DD). Omit to keep it, or send null to clear it.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  dateOfBirth?: string | null;

  @ApiPropertyOptional({ example: 'Male' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  gender?: string;

  @ApiPropertyOptional({ example: 175.5, minimum: 1, maximum: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(300)
  heightCm?: number;

  @ApiPropertyOptional({
    enum: ACTIVITY_LEVELS,
    example: 'MODERATELY_ACTIVE',
  })
  @IsOptional()
  @IsIn(ACTIVITY_LEVELS)
  activityLevel?: ActivityLevel;
}
