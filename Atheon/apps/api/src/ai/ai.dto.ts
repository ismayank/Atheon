import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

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
  @ApiPropertyOptional({ enum: ['en-IN', 'hi-IN'], default: 'en-IN' })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['en-IN', 'hi-IN'])
  language?: 'en-IN' | 'hi-IN';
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

  @ApiPropertyOptional({ enum: ['en-IN', 'hi-IN', 'unknown'] })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['en-IN', 'hi-IN', 'unknown'])
  language?: 'en-IN' | 'hi-IN' | 'unknown';
}
