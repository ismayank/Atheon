import 'reflect-metadata';
import { ConflictException } from '@nestjs/common';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SaveOnboardingDto } from './onboarding.dto.js';
import { OnboardingService } from './onboarding.service.js';

describe('onboarding on disposable PostgreSQL', () => {
  let client: PrismaClient;
  let service: OnboardingService;
  let closeDatabase: () => Promise<void>;
  let a: string;
  let b: string;
  const full: SaveOnboardingDto = {
    goal: 'bulking',
    settings: {
      unitSystem: 'IMPERIAL',
      dietaryPreferences: [],
      allergies: ['Peanuts'],
      availableEquipment: ['BENCH'],
      timezone: 'Asia/Kolkata',
    },
    targets: {
      kcal: 2400,
      p: 125.25,
      c: 260,
      f: 72,
      stepGoal: 8000,
      waterGoalL: 2.125,
    },
  };

  beforeAll(async () => {
    // Use the pinned Prisma CLI's in-memory dev database; never consult DATABASE_URL.
    const require = createRequire(import.meta.url);
    const cli = createRequire(require.resolve('prisma/package.json'));
    const dev = createRequire(cli.resolve('@prisma/dev'));
    const { PGlite } = dev('@electric-sql/pglite');
    const { PGLiteSocketServer } = dev('@electric-sql/pglite-socket');
    const db = await PGlite.create();
    const host = '127.0.0.1';
    const server = new PGLiteSocketServer({
      db,
      host,
      port: 0,
      maxConnections: 4,
    });
    closeDatabase = async () => {
      await server.stop();
      await db.close();
    };
    const sql = await readFile(
      new URL(
        '../../prisma/migrations/20261225104600_init/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await db.exec(sql);
    const listening = new Promise<number>((resolve) =>
      server.addEventListener(
        'listening',
        (e: CustomEvent<{ port: number }>) => resolve(e.detail.port),
        { once: true },
      ),
    );
    await server.start();
    client = new PrismaClient({
      adapter: new PrismaPg({
        host,
        port: await listening,
        user: 'postgres',
        database: 'postgres',
        ssl: false,
        max: 4,
      }),
      transactionOptions: { maxWait: 15000, timeout: 20000 },
    });
    service = new OnboardingService(client as PrismaService);
  }, 90000);

  beforeEach(async () => {
    a = (
      await client.user.create({
        data: { email: `${crypto.randomUUID()}@example.invalid` },
      })
    ).id;
    b = (
      await client.user.create({
        data: { email: `${crypto.randomUUID()}@example.invalid` },
      })
    ).id;
  });

  afterAll(async () => {
    try {
      await client?.$disconnect();
    } finally {
      await closeDatabase?.();
    }
  }, 20000);

  it('round-trips atomic concurrent submissions without duplicates and preserves unrelated users and goals', async () => {
    const initial = await service.get(b);
    expect(initial).toEqual({
      completed: false,
      goal: null,
      targets: null,
      settings: {
        unitSystem: 'METRIC',
        dietaryPreferences: [],
        allergies: [],
        availableEquipment: [],
        timezone: null,
      },
    });
    await client.fitnessGoal.create({
      data: { userId: a, title: 'Other goal', type: 'STRENGTH' },
    });
    expect(await service.get(a)).toEqual(initial);
    const saved = { completed: true, ...full };
    const result = await Promise.all([
      service.save(a, full),
      service.save(a, full),
    ]);
    expect(result).toEqual([saved, saved]);
    expect(await service.get(a)).toEqual(saved);
    await service.save(a, { ...full, goal: 'maintenance' });
    expect(await client.fitnessGoal.count({ where: { userId: a } })).toBe(2);
    expect(
      await client.fitnessGoal.findUnique({ where: { id: a } }),
    ).toMatchObject({ type: 'MUSCLE_MAINTENANCE', userId: a });
    expect(
      await client.fitnessGoal.findFirst({
        where: { title: 'Other goal', userId: a },
      }),
    ).toMatchObject({ type: 'STRENGTH', status: 'ACTIVE' });
    expect(await service.get(b)).toEqual(initial);
  }, 30000);

  it('merges only supplied targets/settings and does not complete unfinished onboarding', async () => {
    expect(() => service.patchSettings(a, {})).toThrow('at least one field');
    expect(() => service.patchTargets(a, {})).toThrow('at least one field');
    expect(await service.patchTargets(a, { p: 114.75 })).toMatchObject({
      completed: false,
      targets: null,
    });
    const { p: _, ...rest } = full.targets;
    expect(await service.patchTargets(a, rest)).toMatchObject({
      completed: false,
      targets: { ...rest, p: 114.75 },
    });
    await service.save(a, full);
    expect(
      await service.patchSettings(a, { timezone: null, allergies: [] }),
    ).toEqual({
      completed: true,
      ...full,
      settings: { ...full.settings, timezone: null, allergies: [] },
    });
    expect(
      (await service.patchTargets(a, { waterGoalL: 3.125 })).targets,
    ).toEqual({ ...full.targets, waterGoalL: 3.125 });
  }, 30000);

  it('rolls back both preceding writes if the final goal conflicts with another owner', async () => {
    await client.fitnessGoal.create({
      data: { id: b, userId: a, type: 'ENDURANCE', title: 'Other owner' },
    });
    const initial = await service.get(b);
    await expect(service.save(b, full)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(await service.get(b)).toEqual(initial);
    expect(await client.userSettings.count({ where: { userId: b } })).toBe(0);
    expect(await client.nutritionTargets.count({ where: { userId: b } })).toBe(
      0,
    );
    expect(
      await client.fitnessGoal.findUnique({ where: { id: b } }),
    ).toMatchObject({ userId: a, type: 'ENDURANCE' });
  }, 30000);
});
