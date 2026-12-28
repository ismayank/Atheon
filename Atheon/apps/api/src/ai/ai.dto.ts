import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const SARVAM_LANGUAGES = [
  'en-IN',
  'hi-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'bn-IN',
  'mr-IN',
  'gu-IN',
  'ml-IN',
  'pa-IN',
  'od-IN',
] as const;

export type SarvamLanguageCode = (typeof SARVAM_LANGUAGES)[number];

export class CoachContextDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(60)
  goalName?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  kcalTarget?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  kcalConsumed?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  proteinTarget?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  proteinConsumed?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  steps?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  stepGoal?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  waterL?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  waterGoalL?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  sleepHours?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  readiness?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  totalVolumeKg?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  sessionsCount?: number;
}

export class ChatDto {
  @ApiPropertyOptional({
    description:
      'Continue your conversation and include recent messages in this request.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID()
  conversationId?: string;

  @ApiProperty({ example: 'Summarize my last seven days.' })
  @IsString()
  @Length(1, 2000)
  @Matches(/\S/)
  prompt!: string;

  @ApiPropertyOptional({
    description:
      'Opt in to sharing your recorded seven-day aggregate with Sarvam for this reply.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  includeSummary?: boolean;

  @ApiPropertyOptional({ description: 'Optional current daily snapshot.' })
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => CoachContextDto)
  context?: CoachContextDto;

  @ApiPropertyOptional({ enum: SARVAM_LANGUAGES, default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(SARVAM_LANGUAGES)
  language?: SarvamLanguageCode;
}

export class TranscriptDto {
  @ApiProperty({ example: 'I ate one bowl of dal.' })
  @IsString()
  @Length(1, 4000)
  @Matches(/\S/)
  transcript!: string;
}

export class SynthesisDto {
  @ApiProperty({ maxLength: 2500 })
  @IsString()
  @Length(1, 2500)
  @Matches(/\S/)
  text!: string;

  @ApiPropertyOptional({ enum: SARVAM_LANGUAGES, default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(SARVAM_LANGUAGES)
  language?: SarvamLanguageCode;
}

export class TranslateDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  @Matches(/\S/)
  text!: string;

  @ApiPropertyOptional({ enum: [...SARVAM_LANGUAGES, 'auto'], default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn([...SARVAM_LANGUAGES, 'auto'])
  sourceLanguage?: SarvamLanguageCode | 'auto';

  @ApiProperty({ enum: SARVAM_LANGUAGES })
  @IsIn(SARVAM_LANGUAGES)
  targetLanguage!: SarvamLanguageCode;

  @ApiPropertyOptional({
    enum: ['mayura:v1', 'sarvam-translate:v1'],
    default: 'mayura:v1',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['mayura:v1', 'sarvam-translate:v1'])
  model?: 'mayura:v1' | 'sarvam-translate:v1';
}

export class RecentTrainingDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0)
  @Max(100)
  sessionsCount?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0)
  @Max(500_000)
  todayVolumeKg?: number;
}

export class TodaysCallDto {
  @ApiPropertyOptional({ enum: ['Fresh', 'Okay', 'Sore', 'Pain'], default: 'Okay' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['Fresh', 'Okay', 'Sore', 'Pain'])
  feeling?: 'Fresh' | 'Okay' | 'Sore' | 'Pain';

  @ApiPropertyOptional({ example: 7.3, nullable: true })
  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsNumber()
  @Min(0)
  @Max(24)
  sleepHours?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsObject()
  @ValidateNested()
  @Type(() => RecentTrainingDto)
  recentTraining?: RecentTrainingDto | null;

  @ApiProperty({ example: 8420 })
  @IsNumber()
  @Min(0)
  @Max(200_000)
  steps!: number;

  @ApiPropertyOptional({ example: 10000 })
  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(1)
  @Max(200_000)
  stepGoal?: number;

  @ApiProperty({ example: 2.4 })
  @IsNumber()
  @Min(0)
  @Max(20)
  waterL!: number;

  @ApiPropertyOptional({ example: 3 })
  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0.1)
  @Max(20)
  waterGoalL?: number;

  @ApiProperty({ example: 110 })
  @IsNumber()
  @Min(0)
  @Max(1000)
  proteinConsumed!: number;

  @ApiPropertyOptional({ example: 150 })
  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(1)
  @Max(1000)
  proteinTarget?: number;

  @ApiPropertyOptional({ enum: ['Low', 'Moderate', 'High'], default: 'Low' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['Low', 'Moderate', 'High'])
  soreness?: 'Low' | 'Moderate' | 'High';

  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isSampleData?: boolean;

  @ApiPropertyOptional({ enum: SARVAM_LANGUAGES, default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(SARVAM_LANGUAGES)
  language?: SarvamLanguageCode;
}

export class AudioDto {
  @ApiProperty({
    description:
      'Base64 recording, optionally prefixed by a data URL. Maximum decoded size 5 MiB.',
  })
  @IsString()
  @Length(4, 7_000_000)
  audioBase64!: string;

  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(100)
  mimeType?: string;

  @ApiPropertyOptional({ enum: [...SARVAM_LANGUAGES, 'unknown'] })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn([...SARVAM_LANGUAGES, 'unknown'])
  language?: SarvamLanguageCode | 'unknown';
}

export class MealPhotoDto {
  @ApiProperty({ description: 'Base64 meal image or data URL (<= 5 MiB decoded).' })
  @IsString()
  @Length(40, 7_500_000)
  imageBase64!: string;

  @ApiPropertyOptional({ example: 'image/jpeg' })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(80)
  mimeType?: string;
}

export class PlanPdfDto {
  @ApiProperty({ description: 'Base64 PDF file or data URL (<= 10 MiB decoded).' })
  @IsString()
  @Length(20, 14_000_000)
  pdfBase64!: string;

  @ApiPropertyOptional({ enum: SARVAM_LANGUAGES, default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(SARVAM_LANGUAGES)
  language?: SarvamLanguageCode;
}

export class ConfirmPlanDto {
  @IsString() @Length(1, 150) @Matches(/\S/) jobId!: string;
  @IsString() @Length(1, 255) @Matches(/\S/) name!: string;
  @IsString() @Length(1, 500_000) @Matches(/\S/) text!: string;
}

export class VoiceClonePepTalkDto {
  @ApiProperty({ description: 'Explicit user consent to clone their voice.' })
  @IsBoolean()
  consent!: boolean;

  @ApiPropertyOptional({ description: 'Base64 reference audio clip.' })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(7_500_000)
  refAudioBase64?: string;

  @ApiPropertyOptional({ example: 'audio/mp4' })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(80)
  refMimeType?: string;

  @ApiPropertyOptional({ description: 'Account-owned voice handle returned by this API.' })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID()
  voiceId?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(1000)
  summaryText?: string;

  @ApiPropertyOptional({ enum: SARVAM_LANGUAGES, default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(SARVAM_LANGUAGES)
  language?: SarvamLanguageCode;
}
