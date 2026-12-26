import { applyDecorators } from '@nestjs/common';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsString,
  IsTimeZone,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Equipment, UnitSystem } from '../generated/prisma/enums.js';

export const goalTypes = {
  bulking: 'MUSCLE_GAIN',
  cutting: 'WEIGHT_LOSS',
  maintenance: 'MUSCLE_MAINTENANCE',
} as const;
export type Goal = keyof typeof goalTypes;

function TextList(example: string[]) {
  return applyDecorators(
    ApiProperty({ type: [String], maxItems: 20, uniqueItems: true, example }),
    IsArray(),
    ArrayMaxSize(20),
    ArrayUnique(),
    IsString({ each: true }),
    MaxLength(60, { each: true }),
    Matches(/^(?![\s\S]*[\x00-\x1f\x7f])\S(?:[\s\S]*\S)?$/u, { each: true }),
  );
}

export class SettingsDto {
  @ApiProperty({ enum: UnitSystem, example: 'METRIC' })
  @IsEnum(UnitSystem)
  unitSystem: UnitSystem;

  @TextList(['Vegetarian'])
  dietaryPreferences: string[];

  @TextList(['Peanuts'])
  allergies: string[];

  @ApiProperty({
    enum: Equipment,
    isArray: true,
    uniqueItems: true,
    example: ['DUMBBELL'],
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(Object.keys(Equipment).length)
  @IsEnum(Equipment, { each: true })
  availableEquipment: Equipment[];

  @ApiProperty({ type: String, nullable: true, example: 'Asia/Kolkata' })
  @ValidateIf((_, value) => value !== null)
  @Matches(/^[A-Za-z]/)
  @IsTimeZone()
  @MaxLength(100)
  timezone: string | null;
}

function Target(
  minimum: number,
  maximum: number,
  decimals: number,
  example: number,
) {
  return applyDecorators(
    ApiProperty({
      type: decimals ? 'number' : 'integer',
      minimum,
      maximum,
      example,
    }),
    decimals ? IsNumber() : IsInt(),
    ValidateBy({
      name: 'precision',
      validator: {
        validate: (value) =>
          typeof value === 'number' &&
          Number(value.toFixed(decimals)) === value,
        defaultMessage: () =>
          `Each target must use at most ${decimals} decimal places.`,
      },
    }),
    Min(minimum),
    Max(maximum),
  );
}

export class TargetsDto {
  @Target(1200, 10000, 0, 2200)
  kcal: number;

  @Target(40, 1000, 2, 120)
  p: number;

  @Target(20, 1500, 2, 260)
  c: number;

  @Target(20, 500, 2, 75)
  f: number;

  @Target(2000, 100000, 0, 8000)
  stepGoal: number;

  @Target(1, 6, 3, 2.5)
  waterGoalL: number;
}

export class SaveOnboardingDto {
  @ApiProperty({ enum: Object.keys(goalTypes), example: 'maintenance' })
  @IsIn(Object.keys(goalTypes))
  goal: Goal;

  @ApiProperty({ type: SettingsDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SettingsDto)
  settings: SettingsDto;

  @ApiProperty({ type: TargetsDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => TargetsDto)
  targets: TargetsDto;
}

export class PatchSettingsDto extends PartialType(SettingsDto, {
  skipNullProperties: false,
}) {}
export class PatchTargetsDto extends PartialType(TargetsDto, {
  skipNullProperties: false,
}) {}
