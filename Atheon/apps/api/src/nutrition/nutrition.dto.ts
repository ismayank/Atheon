import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  NotContains,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import { MealType } from '../generated/prisma/enums.js';

const optional = () =>
  ValidateIf((_obj, value: unknown) => value !== undefined);
const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
const amount = (minimum = 0) =>
  applyDecorators(
    ApiPropertyOptional({
      type: Number,
      minimum,
      maximum: 999999.99,
      multipleOf: 0.01,
    }),
    optional(),
    ValidateBy({
      name: 'servingAmount',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'number' &&
          /^\d+(?:\.\d{1,2})?$/.test(String(value)),
        defaultMessage: () =>
          '$property must be a number with at most two decimal places',
      },
    }),
    Min(minimum),
    Max(999999.99),
  );

export class SearchFoodDto {
  @ApiPropertyOptional({
    description: 'Case-insensitive substring; omit to browse.',
  })
  @optional()
  @trim()
  @IsString()
  @Length(1, 100)
  q?: string;
}

export class MealHistoryDto {
  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @optional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @optional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;
}

export class DailyDto {
  @ApiPropertyOptional({
    format: 'date',
    description: 'Local calendar date, defaults to today.',
  })
  @optional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date?: string;
}

export class CreateMealDto {
  @ApiProperty({ enum: MealType })
  @IsEnum(MealType)
  mealType!: MealType;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Timestamp with offset or Z; defaults to now.',
  })
  @optional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(
    /^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  consumedAt?: string;

  @ApiPropertyOptional({
    description:
      'Catalog ID. Do not combine with name, quantityUnit or nutrient totals.',
  })
  @optional()
  @trim()
  @IsString()
  @Length(1, 100)
  foodId?: string;

  @ApiPropertyOptional({ description: 'Required for manual entries.' })
  @optional()
  @trim()
  @IsString()
  @Length(1, 200)
  @NotContains('\u0000')
  name?: string;

  @amount(0.01)
  quantity?: number;

  @ApiPropertyOptional()
  @optional()
  @trim()
  @IsString()
  @Length(1, 30)
  @NotContains('\u0000')
  quantityUnit?: string;

  @amount() calories?: number;
  @amount() proteinGrams?: number;
  @amount() carbsGrams?: number;
  @amount() fatGrams?: number;
  @amount() fiberGrams?: number;
}

export class UpdateMealDto extends PartialType(CreateMealDto, {
  skipNullProperties: false,
}) {}
