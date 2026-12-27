import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  Equipment,
  ExerciseType,
  MuscleGroup,
  WorkoutStatus,
} from '../generated/prisma/enums.js';

const Optional = () => ValidateIf((_, value: unknown) => value !== undefined);
const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
const QueryInt = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  );
const Measurement = () =>
  ValidateBy({
    name: 'measurement',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'number' && /^\d+(\.\d{1,2})?$/.test(String(value)),
      defaultMessage: () =>
        '$property must be a nonnegative number with at most two decimal places',
    },
  });

export class PageDto {
  @Optional()
  @QueryInt()
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 30;

  @Optional()
  @QueryInt()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  offset = 0;
}

export class CatalogDto extends PageDto {
  @Optional()
  @Trim()
  @Length(1, 150)
  q?: string;

  @Optional()
  @IsEnum(ExerciseType)
  type?: ExerciseType;

  @Optional()
  @IsEnum(MuscleGroup)
  muscleGroup?: MuscleGroup;

  @Optional()
  @IsEnum(Equipment)
  equipment?: Equipment;
}

export class CreateExerciseDto {
  @Trim()
  @Length(1, 150)
  name: string;

  @Optional()
  @Trim()
  @Length(1, 3000)
  description?: string;

  @IsEnum(ExerciseType)
  type: ExerciseType;

  @IsEnum(MuscleGroup)
  primaryMuscleGroup: MuscleGroup;

  @Optional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(12)
  @IsEnum(MuscleGroup, { each: true })
  secondaryMuscles?: MuscleGroup[];

  @Optional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(12)
  @IsEnum(Equipment, { each: true })
  equipment?: Equipment[];

  @Optional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @Length(1, 500, { each: true })
  instructions?: string[];
}

export class AddExerciseDto {
  @IsUUID()
  exerciseId: string;

  @Optional()
  @Trim()
  @Length(0, 2000)
  notes?: string;
}

export class PlanExerciseDto extends AddExerciseDto {
  @Optional()
  @IsInt()
  @Min(1)
  @Max(100)
  targetSets?: number;

  @Optional()
  @IsInt()
  @Min(1)
  @Max(1000)
  targetRepsMin?: number;

  @Optional()
  @IsInt()
  @Min(1)
  @Max(1000)
  targetRepsMax?: number;

  @Optional()
  @IsInt()
  @Min(0)
  @Max(86400)
  restSeconds?: number;
}

export class PlanDto {
  @Trim()
  @Length(1, 150)
  name: string;

  @Optional()
  @Trim()
  @Length(0, 3000)
  description?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @Type(() => PlanExerciseDto)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  exercises: PlanExerciseDto[];
}

export class StartDto {
  @Optional()
  @IsUUID()
  planId?: string;

  @Optional()
  @Trim()
  @Length(1, 150)
  name?: string;
}

export class NotesDto {
  @Trim()
  @Length(0, 2000)
  notes: string;
}

export class LogSetDto {
  @Optional()
  @IsUUID()
  sessionExerciseId?: string;

  @Optional()
  @IsUUID()
  exerciseId?: string;

  @Optional()
  @IsInt()
  @Min(1)
  @Max(10000)
  reps?: number;

  @Optional()
  @Measurement()
  @Min(0)
  @Max(99999.99)
  weightKg?: number;

  @Optional()
  @IsInt()
  @Min(1)
  @Max(604800)
  durationSeconds?: number;

  @Optional()
  @Measurement()
  @Min(0.01)
  @Max(99999999.99)
  distanceMeters?: number;

  @Optional()
  @Trim()
  @Length(0, 2000)
  notes?: string;
}

export class HistoryDto extends PageDto {
  @Optional()
  @IsEnum(WorkoutStatus)
  status?: WorkoutStatus;
}

export class WorkingWeightDto {
  @Measurement()
  @Min(0)
  @Max(99999.99)
  weightKg: number;
}

export class JourneySetDto {
  @Optional()
  @Measurement()
  @Min(0)
  @Max(99999.99)
  weightKg?: number;

  @IsInt()
  @Min(1)
  @Max(10000)
  reps: number;

  @IsBoolean()
  done: boolean;
}

export class JourneyExerciseDto {
  @Trim()
  @Length(1, 150)
  name: string;

  @IsEnum(MuscleGroup)
  muscle: MuscleGroup;

  @Optional()
  @Type(() => JourneySetDto)
  @IsObject()
  @ValidateNested()
  initialSet?: JourneySetDto;
}

export class ProgressDto {
  @Optional()
  @QueryInt()
  @IsInt()
  @Min(1)
  @Max(366)
  days = 28;
}
