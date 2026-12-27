import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  AddExerciseDto,
  CatalogDto,
  CreateExerciseDto,
  HistoryDto,
  JourneyExerciseDto,
  JourneySetDto,
  LogSetDto,
  PageDto,
  PlanDto,
  StartDto,
} from './training.dto.js';

type Tx = Prisma.TransactionClient;
const visible = (userId: string): Prisma.ExerciseWhereInput => ({
  OR: [
    { isCustom: false, createdById: null },
    { isCustom: true, createdById: userId },
  ],
});
const planDetails = {
  exercises: { orderBy: { order: 'asc' }, include: { exercise: true } },
} as const;
const sessionDetails = {
  exercises: {
    orderBy: { order: 'asc' },
    include: {
      exercise: { select: { primaryMuscleGroup: true } },
      sets: { orderBy: { setNumber: 'asc' } },
    },
  },
} as const;
const missing = (kind: string) => new NotFoundException(`${kind} not found.`);

@Injectable()
export class TrainingService {
  constructor(private readonly db: PrismaService) {}

  catalog(
    userId: string,
    { limit, offset, q, type, muscleGroup, equipment }: CatalogDto,
  ) {
    return this.db.exercise.findMany({
      where: {
        ...visible(userId),
        type,
        name: q ? { contains: q, mode: 'insensitive' } : undefined,
        primaryMuscleGroup: muscleGroup,
        equipment: equipment ? { has: equipment } : undefined,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit,
      skip: offset,
    });
  }

  createExercise(userId: string, dto: CreateExerciseDto) {
    return this.db.exercise.create({
      data: {
        name: dto.name,
        description: dto.description,
        type: dto.type,
        primaryMuscleGroup: dto.primaryMuscleGroup,
        secondaryMuscles: dto.secondaryMuscles,
        equipment: dto.equipment,
        instructions: dto.instructions,
        isCustom: true,
        createdById: userId,
      },
    });
  }

  plans(userId: string, { limit, offset }: PageDto) {
    return this.db.workoutPlan.findMany({
      where: { userId, isActive: true },
      include: planDetails,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
    });
  }

  async plan(userId: string, id: string) {
    const plan = await this.db.workoutPlan.findFirst({
      where: { id, userId, isActive: true },
      include: planDetails,
    });
    if (!plan) throw missing('Plan');
    return plan;
  }

  savePlan(userId: string, dto: PlanDto, id?: string) {
    return this.db.$transaction(async (tx) => {
      if (id) await this.lockPlan(tx, userId, id);
      const ids = [
        ...new Set(dto.exercises.map((e) => e.exerciseId.toLowerCase())),
      ];
      const count = await tx.exercise.count({
        where: { ...visible(userId), id: { in: ids } },
      });
      if (count !== ids.length) throw missing('Exercise');
      const create = dto.exercises.map((e, i) => {
        if (
          e.targetRepsMin !== undefined &&
          e.targetRepsMax !== undefined &&
          e.targetRepsMin > e.targetRepsMax
        ) {
          throw new BadRequestException(
            'targetRepsMax must be at least targetRepsMin.',
          );
        }
        return {
          exerciseId: e.exerciseId,
          order: i + 1,
          targetSets: e.targetSets,
          targetRepsMin: e.targetRepsMin,
          targetRepsMax: e.targetRepsMax,
          restSeconds: e.restSeconds,
          notes: e.notes,
        };
      });
      const data = {
        name: dto.name,
        description: dto.description ?? null,
        exercises: { create },
      };
      if (id) {
        await tx.workoutPlanExercise.deleteMany({
          where: { workoutPlanId: id },
        });
        return tx.workoutPlan.update({
          where: { id, userId },
          data,
          include: planDetails,
        });
      }
      return tx.workoutPlan.create({
        data: { ...data, userId },
        include: planDetails,
      });
    });
  }

  async archivePlan(userId: string, id: string) {
    const result = await this.db.workoutPlan.updateMany({
      where: { id, userId, isActive: true },
      data: { isActive: false },
    });
    if (!result.count) throw missing('Plan');
  }

  private async lockPlan(tx: Tx, userId: string, id: string) {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM workout_plans WHERE id = ${id}::uuid AND "userId" = ${userId}::uuid AND "isActive" FOR UPDATE`;
    if (!rows.length) throw missing('Plan');
  }

  start(userId: string, dto: StartDto) {
    return this.db.$transaction(async (tx) => {
      // Lock the owner even when no active session exists yet.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      if (
        await tx.workoutSession.findFirst({
          where: { userId, status: 'IN_PROGRESS' },
          select: { id: true },
        })
      ) {
        throw new ConflictException(
          'Finish or cancel the active workout first.',
        );
      }
      if (dto.planId) await this.lockPlan(tx, userId, dto.planId);
      const plan = dto.planId
        ? await tx.workoutPlan.findFirst({
            where: { id: dto.planId, userId, isActive: true },
            include: planDetails,
          })
        : null;
      if (dto.planId && !plan) throw missing('Plan');
      return tx.workoutSession.create({
        data: {
          userId,
          name: dto.name ?? plan?.name,
          exercises: {
            create:
              plan?.exercises.map(({ exercise, order, notes }) => ({
                exerciseId: exercise.id,
                exerciseName: exercise.name,
                order,
                notes,
              })) ?? [],
          },
        },
        include: sessionDetails,
      });
    });
  }

  active(userId: string) {
    return this.db.workoutSession.findFirst({
      where: { userId, status: 'IN_PROGRESS' },
      include: sessionDetails,
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });
  }

  async session(userId: string, id: string) {
    const result = await this.db.workoutSession.findFirst({
      where: { id, userId },
      include: sessionDetails,
    });
    if (!result) throw missing('Workout');
    return result;
  }

  history(userId: string, { limit, offset, status }: HistoryDto) {
    return this.db.workoutSession.findMany({
      where: { userId, status: status ?? 'COMPLETED' },
      include: sessionDetails,
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
    });
  }

  private changeSession<T>(
    userId: string,
    id: string,
    operation: (tx: Tx, startedAt: Date) => Promise<T>,
  ) {
    return this.db.$transaction(async (tx) => {
      // Serialize set numbering, exercise edits and finalization on the same row.
      const [session] = await tx.$queryRaw<
        { status: string; startedAt: Date }[]
      >`
        SELECT status, "startedAt" FROM workout_sessions WHERE id = ${id}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`;
      if (!session) throw missing('Workout');
      if (session.status !== 'IN_PROGRESS')
        throw new ConflictException('Workout is no longer in progress.');
      return operation(tx, session.startedAt);
    });
  }

  private async append(
    tx: Tx,
    userId: string,
    workoutSessionId: string,
    { exerciseId, notes }: AddExerciseDto,
  ) {
    const exercise = await tx.exercise.findFirst({
      where: { ...visible(userId), id: exerciseId },
      select: { name: true },
    });
    if (!exercise) throw missing('Exercise');
    const last = await tx.workoutSessionExercise.aggregate({
      where: { workoutSessionId },
      _max: { order: true },
    });
    return tx.workoutSessionExercise.create({
      data: {
        workoutSessionId,
        exerciseId,
        exerciseName: exercise.name,
        order: (last._max.order ?? 0) + 1,
        notes,
      },
    });
  }

  addExercise(userId: string, id: string, dto: AddExerciseDto) {
    return this.changeSession(userId, id, (tx) =>
      this.append(tx, userId, id, dto),
    );
  }

  journeyExercise(userId: string, id: string, dto: JourneyExerciseDto) {
    return this.changeSession(userId, id, async (tx) => {
      const exercise =
        (await tx.exercise.findFirst({
          where: {
            ...visible(userId),
            name: { equals: dto.name, mode: 'insensitive' },
          },
          orderBy: [{ isCustom: 'asc' }, { id: 'asc' }],
        })) ??
        (await tx.exercise.create({
          data: {
            name: dto.name,
            type: 'STRENGTH',
            primaryMuscleGroup: dto.muscle,
            isCustom: true,
            createdById: userId,
          },
        }));
      const entry = await this.append(tx, userId, id, {
        exerciseId: exercise.id,
      });
      const prior = dto.initialSet
        ? null
        : await tx.workoutSessionExercise.findFirst({
            where: {
              exerciseId: exercise.id,
              workoutSession: { userId, status: 'COMPLETED' },
              nextWeightKg: { not: null },
            },
            orderBy: [
              { workoutSession: { completedAt: 'desc' } },
              { order: 'desc' },
            ],
            select: { nextWeightKg: true },
          });
      const set = dto.initialSet ?? {
        reps: 10,
        weightKg: prior?.nextWeightKg ?? 0,
        done: false,
      };
      await tx.workoutSet.create({
        data: {
          workoutSessionExerciseId: entry.id,
          setNumber: 1,
          reps: set.reps,
          weightKg: set.weightKg,
          isCompleted: set.done,
        },
      });
      return entry;
    });
  }

  saveSet(
    userId: string,
    id: string,
    entry: string,
    dto: JourneySetDto,
    set?: string,
  ) {
    return this.changeSession(userId, id, async (tx) => {
      if (
        !(await tx.workoutSessionExercise.count({
          where: { id: entry, workoutSessionId: id },
        }))
      )
        throw missing('Workout exercise');
      const data = {
        reps: dto.reps,
        weightKg: dto.weightKg,
        isCompleted: dto.done,
      };
      if (set) {
        if (
          !(
            await tx.workoutSet.updateMany({
              where: { id: set, workoutSessionExerciseId: entry },
              data,
            })
          ).count
        )
          throw missing('Workout set');
      } else {
        const last = await tx.workoutSet.aggregate({
          where: { workoutSessionExerciseId: entry },
          _max: { setNumber: true },
        });
        await tx.workoutSet.create({
          data: {
            ...data,
            workoutSessionExerciseId: entry,
            setNumber: (last._max.setNumber ?? 0) + 1,
          },
        });
      }
    });
  }

  removeSet(userId: string, id: string, entry: string, set: string) {
    return this.changeSession(userId, id, async (tx) => {
      if (
        !(
          await tx.workoutSet.deleteMany({
            where: {
              id: set,
              workoutSessionExerciseId: entry,
              workoutSessionExercise: { workoutSessionId: id },
            },
          })
        ).count
      )
        throw missing('Workout set');
    });
  }

  async workingWeight(
    userId: string,
    id: string,
    entry: string,
    weightKg: number,
  ) {
    const result = await this.db.workoutSessionExercise.updateMany({
      where: {
        id: entry,
        workoutSessionId: id,
        workoutSession: { userId, status: 'COMPLETED' },
        sets: {
          some: {
            isCompleted: true,
            reps: { not: null },
            weightKg: { not: null },
          },
        },
      },
      data: { nextWeightKg: weightKg },
    });
    if (!result.count) throw missing('Completed weighted exercise');
    return { weightKg };
  }

  editExercise(
    userId: string,
    id: string,
    sessionExerciseId: string,
    notes: string,
  ) {
    return this.changeSession(userId, id, async (tx) => {
      const result = await tx.workoutSessionExercise.updateMany({
        where: { id: sessionExerciseId, workoutSessionId: id },
        data: { notes },
      });
      if (!result.count) throw missing('Workout exercise');
    });
  }

  removeExercise(userId: string, id: string, sessionExerciseId: string) {
    return this.changeSession(userId, id, async (tx) => {
      const result = await tx.workoutSessionExercise.deleteMany({
        where: { id: sessionExerciseId, workoutSessionId: id },
      });
      if (!result.count) throw missing('Workout exercise');
    });
  }

  async logSet(userId: string, id: string, dto: LogSetDto) {
    const { sessionExerciseId, exerciseId, ...metrics } = dto;
    if (!!sessionExerciseId === !!exerciseId)
      throw new BadRequestException(
        'Supply either sessionExerciseId or exerciseId.',
      );
    if (
      dto.reps === undefined &&
      dto.durationSeconds === undefined &&
      dto.distanceMeters === undefined
    ) {
      throw new BadRequestException(
        'Log reps, durationSeconds, or distanceMeters.',
      );
    }
    return this.changeSession(userId, id, async (tx) => {
      const matches = await tx.workoutSessionExercise.findMany({
        where: { workoutSessionId: id, id: sessionExerciseId, exerciseId },
        select: { id: true },
        take: 2,
      });
      if (matches.length > 1)
        throw new BadRequestException(
          'Exercise occurs more than once; use sessionExerciseId.',
        );
      if (sessionExerciseId && !matches.length)
        throw missing('Workout exercise');
      const entry =
        matches[0] ??
        (await this.append(tx, userId, id, { exerciseId: exerciseId! }));
      const last = await tx.workoutSet.aggregate({
        where: { workoutSessionExerciseId: entry.id },
        _max: { setNumber: true },
      });
      return tx.workoutSet.create({
        data: {
          ...metrics,
          workoutSessionExerciseId: entry.id,
          setNumber: (last._max.setNumber ?? 0) + 1,
          isCompleted: true,
        },
      });
    });
  }

  end(userId: string, id: string, status: 'COMPLETED' | 'CANCELLED') {
    return this.changeSession(userId, id, async (tx, startedAt) => {
      if (
        status === 'COMPLETED' &&
        !(await tx.workoutSet.count({
          where: {
            workoutSessionExercise: { workoutSessionId: id },
            isCompleted: true,
          },
        }))
      )
        throw new BadRequestException(
          'Log a set before finishing, or cancel the workout.',
        );
      // startedAt comes from PostgreSQL, so use the same clock for the finish.
      const [{ endedAt }] = await tx.$queryRaw<
        { endedAt: Date }[]
      >`SELECT clock_timestamp() AS "endedAt"`;
      return tx.workoutSession.update({
        where: { id, userId },
        data: {
          status,
          completedAt: status === 'COMPLETED' ? endedAt : null,
          durationSeconds: Math.max(
            0,
            Math.floor((+endedAt - +startedAt) / 1000),
          ),
        },
        include: sessionDetails,
      });
    });
  }
}
