import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { Type } from '@nestjs/common';
import {
  CatalogDto,
  CreateExerciseDto,
  HistoryDto,
  JourneyExerciseDto,
  JourneySetDto,
  WorkingWeightDto,
  LogSetDto,
  PlanDto,
  StartDto,
} from './training.dto.js';
import { TrainingService } from './training.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const uuid = '0b8b7e34-b82d-4879-a227-bbc73e227021';

describe('training request validation', () => {
  it.each<[Type, unknown]>([
    [
      CreateExerciseDto,
      { name: ' ', primaryMuscleGroup: 'ABS', type: 'STRENGTH' },
    ],
    [StartDto, { userId: uuid }],
    [WorkingWeightDto, { weightKg: -1 }],
    [JourneySetDto, { reps: 2.5, weightKg: 12, done: true }],
    [
      JourneyExerciseDto,
      {
        name: 'Press',
        muscle: 'CHEST',
        initialSet: { reps: 2, weightKg: 12, done: 'no' },
      },
    ],
    [
      CreateExerciseDto,
      {
        name: 'Hold',
        primaryMuscleGroup: 'ABS',
        type: 'STRENGTH',
        instructions: [' '],
      },
    ],
    [LogSetDto, { sessionExerciseId: uuid, reps: null }],
    [LogSetDto, { exerciseId: uuid, weightKg: 0.005 }],
    [LogSetDto, { exerciseId: uuid, weightKg: 1e-8 }],
    [LogSetDto, { exerciseId: uuid, reps: -1 }],
    [LogSetDto, { exerciseId: uuid, reps: '10' }],
    [PlanDto, { name: 'A', exercises: [[{ exerciseId: uuid }]] }],
    [PlanDto, { name: 'A', exercises: [{ exerciseId: uuid, order: 9 }] }],
    [PlanDto, { name: 'A', exercises: [{ exerciseId: uuid, targetSets: 0 }] }],
    [CatalogDto, { limit: 'NaN' }],
    [HistoryDto, { offset: '-1' }],
  ])(
    'rejects malformed values or untrusted fields',
    async (metatype, value) => {
      await expect(
        pipe.transform(value, { type: 'body', metatype }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('accepts nested targets and parses pagination without coercing body measurements', async () => {
    await expect(
      pipe.transform(
        { name: '  Core ', exercises: [{ exerciseId: uuid, targetSets: 2 }] },
        { type: 'body', metatype: PlanDto },
      ),
    ).resolves.toMatchObject({ name: 'Core', exercises: [{ targetSets: 2 }] });
    await expect(
      pipe.transform({ limit: '2' }, { type: 'query', metatype: CatalogDto }),
    ).resolves.toMatchObject({ limit: 2, offset: 0 });
  });

  it.each<LogSetDto>([
    { reps: 3 },
    { exerciseId: uuid, sessionExerciseId: uuid, reps: 2 },
    { exerciseId: uuid, weightKg: 6 },
  ])('rejects ambiguous or unmeasured set logs before writing', async (dto) => {
    await expect(
      new TrainingService({} as PrismaService).logSet(uuid, uuid, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
