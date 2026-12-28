import 'reflect-metadata';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { disposableDatabase } from '../../test/disposable-database.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TrainingProgressService } from './training-progress.service.js';
import { TrainingService } from './training.service.js';

describe('training on disposable PostgreSQL', () => {
  let db: Awaited<ReturnType<typeof disposableDatabase>>;
  let training: TrainingService;
  let progress: TrainingProgressService;
  let alice: string;
  let bob: string;
  let bench: string;
  const page = { limit: 30, offset: 0 };

  beforeAll(async () => {
    db = await disposableDatabase({ nonUtcClock: true });
    training = new TrainingService(db.client as PrismaService);
    progress = new TrainingProgressService(db.client as PrismaService);
    bench = (
      await db.client.exercise.findFirstOrThrow({
        where: { name: 'Bench press' },
      })
    ).id;
  }, 90000);
  beforeEach(async () => {
    const user = async () =>
      (
        await db.client.user.create({
          data: { email: `${crypto.randomUUID()}@example.invalid` },
        })
      ).id;
    alice = await user();
    bob = await user();
  });
  afterAll(async () => {
    await db?.close();
  }, 30000);

  it('hides private catalog entries and rejects foreign plan/session identifiers', async () => {
    const custom = await training.createExercise(alice, {
      name: 'My row',
      type: 'STRENGTH',
      primaryMuscleGroup: 'BACK',
    });
    expect(await training.catalog(bob, { ...page, q: 'My row' })).toEqual([]);
    expect(
      await training.catalog(alice, { ...page, q: 'MY ROW' }),
    ).toMatchObject([{ id: custom.id }]);
    expect(
      await training.catalog(bob, { ...page, equipment: 'BARBELL' }),
    ).toContainEqual(expect.objectContaining({ id: bench }));
    const routine = { name: 'Push', exercises: [{ exerciseId: custom.id }] };
    const plan = await training.savePlan(alice, routine);
    await expect(training.savePlan(bob, routine)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      training.savePlan(
        bob,
        { ...routine, exercises: [{ exerciseId: bench }] },
        plan.id,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(training.archivePlan(bob, plan.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      training.start(bob, { planId: plan.id }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const workout = await training.start(bob, {});
    await expect(
      training.addExercise(bob, workout.id, { exerciseId: custom.id }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      training.logSet(alice, workout.id, { exerciseId: bench, reps: 1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const own = await training.start(alice, { planId: plan.id });
    await expect(
      training.logSet(bob, workout.id, {
        sessionExerciseId: own.exercises[0].id,
        reps: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      training.removeExercise(bob, workout.id, own.exercises[0].id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('snapshots routines, preserves set order under concurrent logging and closes history to further edits', async () => {
    const plan = await training.savePlan(alice, {
      name: 'Plan',
      exercises: [{ exerciseId: bench, targetSets: 2, notes: 'Slow' }],
    });
    const beforeStart = Date.now();
    const session = await training.start(alice, { planId: plan.id });
    await training.savePlan(
      alice,
      { name: 'Other', exercises: [{ exerciseId: bench, notes: 'Changed' }] },
      plan.id,
    );
    await training.archivePlan(alice, plan.id);
    expect(await training.plans(alice, page)).toEqual([]);
    await expect(
      training.end(alice, session.id, 'COMPLETED'),
    ).rejects.toBeInstanceOf(BadRequestException);
    const dto = {
      sessionExerciseId: session.exercises[0].id,
      reps: 8,
      weightKg: 17.25,
    };
    await Promise.all([
      training.logSet(alice, session.id, dto),
      training.logSet(alice, session.id, dto),
    ]);
    const completed = await training.end(alice, session.id, 'COMPLETED');
    const afterEnd = Date.now();
    expect(completed.durationSeconds).toBeLessThanOrEqual(
      Math.ceil((afterEnd - beforeStart) / 1000),
    );
    expect(+completed.completedAt!).toBeGreaterThanOrEqual(beforeStart);
    expect(+completed.completedAt!).toBeLessThanOrEqual(afterEnd);
    expect(completed.durationSeconds).toBe(
      Math.floor((+completed.completedAt! - +completed.startedAt) / 1000),
    );
    expect(completed).toMatchObject({
      name: 'Plan',
      status: 'COMPLETED',
      exercises: [
        { notes: 'Slow', sets: [{ setNumber: 1 }, { setNumber: 2 }] },
      ],
    });
    await expect(
      training.logSet(alice, session.id, dto),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      training.end(alice, session.id, 'COMPLETED'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await training.history(alice, page)).toMatchObject([
      { id: session.id },
    ]);
    expect(await training.history(bob, page)).toEqual([]);
    expect(await progress.progress(alice, 7)).toMatchObject({
      completedWorkoutsWithSets: 1,
      volumeKg: 276,
      setsByPrimaryMuscle: { CHEST: 2 },
      performance: [
        {
          maxWeightKg: 17.25,
          maxReps: 8,
          durationSeconds: null,
          distanceMeters: null,
        },
      ],
    });
    expect(await progress.progress(bob, 7)).toMatchObject({
      completedWorkoutsWithSets: 0,
      volumeKg: null,
      performance: [],
    });
  }, 30000);

  it('prevents duplicate active sessions and keeps cancelled sets out of progress', async () => {
    const starts = await Promise.allSettled([
      training.start(alice, {}),
      training.start(alice, {}),
    ]);
    expect(starts.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      starts.filter((r) => r.status === 'rejected')[0]?.reason,
    ).toBeInstanceOf(ConflictException);
    const session = (await training.active(alice))!;
    const entry = await training.addExercise(alice, session.id, {
      exerciseId: bench,
    });
    const second = await training.addExercise(alice, session.id, {
      exerciseId: bench,
    });
    await expect(
      training.logSet(alice, session.id, { exerciseId: bench, reps: 8 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await training.removeExercise(alice, session.id, second.id);
    await training.editExercise(alice, session.id, entry.id, 'Updated');
    await training.logSet(alice, session.id, { exerciseId: bench, reps: 8 });
    await training.end(alice, session.id, 'CANCELLED');
    expect(await training.active(alice)).toBeNull();
    expect(await training.history(alice, page)).toEqual([]);
    expect(
      await training.history(alice, { ...page, status: 'CANCELLED' }),
    ).toMatchObject([{ completedAt: null, exercises: [{ notes: 'Updated' }] }]);
    expect(await progress.progress(alice, 7)).toMatchObject({
      completedWorkoutsWithSets: 0,
      performance: [],
    });
  }, 30000);

  it('resumes drafts, persists set edits, and applies an owned completed exercise target to its next workout', async () => {
    const session = await training.start(alice, {});
    const row = await training.journeyExercise(alice, session.id, {
      name: 'Bench press',
      muscle: 'CHEST',
    });
    const active = (await training.active(alice))!;
    const set = active.exercises[0].sets[0];
    expect(set.isCompleted).toBe(false);
    await expect(
      training.workingWeight(alice, session.id, row.id, 32),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      training.saveSet(
        bob,
        session.id,
        row.id,
        { reps: 1, done: true, weightKg: 5 },
        set.id,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await training.saveSet(
      alice,
      session.id,
      row.id,
      { reps: 8, weightKg: 30.25, done: true },
      set.id,
    );
    await training.saveSet(alice, session.id, row.id, {
      reps: 6,
      weightKg: 35,
      done: false,
    });
    const second = (await training.session(alice, session.id)).exercises[0]
      .sets[1];
    await training.removeSet(alice, session.id, row.id, second.id);
    await training.end(alice, session.id, 'COMPLETED');
    await expect(
      training.removeSet(alice, session.id, row.id, set.id),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      training.workingWeight(bob, session.id, row.id, 80),
    ).rejects.toBeInstanceOf(NotFoundException);
    await training.workingWeight(alice, session.id, row.id, 32.75);
    const historic = (await training.history(alice, page))[0].exercises[0];
    expect(Number(historic.nextWeightKg)).toBe(32.75);
    expect(historic.sets.map((s) => [s.reps, Number(s.weightKg)])).toEqual([
      [8, 30.25],
    ]);
    for (const [user, weight] of [
      [alice, 32.75],
      [bob, 0],
    ] as const) {
      const next = await training.start(user, {});
      await training.journeyExercise(user, next.id, {
        name: 'bench press',
        muscle: 'CHEST',
      });
      const draft = (await training.session(user, next.id)).exercises[0];
      expect(draft.exerciseId).toBe(bench);
      expect(Number(draft.sets[0].weightKg)).toBe(weight);
      expect(draft.sets[0].isCompleted).toBe(false);
    }
  }, 30000);
});
