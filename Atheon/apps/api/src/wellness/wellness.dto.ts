import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const sources = ['manual', 'health-connect', 'healthkit', 'pedometer'] as const;
type Source = (typeof sources)[number];
const Optional = () => ValidateIf((_, value) => value !== undefined);
const Measurement = (min: number, max: number, decimal = false) =>
  applyDecorators(
    ValidateIf((_, value) => value != null),
    decimal ? IsNumber({ maxDecimalPlaces: 2 }) : IsInt(),
    Min(min),
    Max(max),
  );

export class DateQuery {
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
}

export class HistoryQuery {
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string;
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @Optional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;
}

class TimestampDto {
  @Optional()
  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  recordedAt?: string;
}

class ManualLogDto extends TimestampDto {
  @Optional() @IsIn(sources) source?: Source;
}

export class ActivityDto extends TimestampDto {
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
  @IsIn(sources) source: Source;
  @Measurement(0, 2147483647) steps?: number | null;
  @Measurement(0, 2147483647) activeCalories?: number | null;
  @Measurement(0, 2147483647) distanceMeters?: number | null;
}

export class HydrationDto extends ManualLogDto {
  @IsInt() @Min(1) @Max(10000) amountMl: number;
  @Optional() @IsBoolean() quickAdd?: boolean;
}

export class WaterCorrectionDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsIn(['subtract', 'reset']) action: 'subtract' | 'reset';
  @ValidateIf((dto, value) => dto.action === 'subtract' || value !== undefined)
  @IsInt() @Min(1) @Max(10000) amountMl?: number;
}

export class RecoveryDto extends ManualLogDto {
  @Optional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
  @Measurement(0, 1440) sleepMinutes?: number | null;
  @Measurement(0, 10) soreness?: number | null;
}

export class BodyMetricDto extends ManualLogDto {
  @Measurement(0.01, 9999.99, true) weightKg?: number | null;
  @Measurement(0, 100, true) bodyFatPct?: number | null;
  @Measurement(0.01, 9999.99, true) chestCm?: number | null;
  @Measurement(0.01, 9999.99, true) waistCm?: number | null;
  @Measurement(0.01, 9999.99, true) hipsCm?: number | null;
  @Optional() @IsString() @MaxLength(2000) notes?: string;
}
