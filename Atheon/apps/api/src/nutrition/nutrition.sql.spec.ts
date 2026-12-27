import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { disposableDatabase } from '../../test/disposable-database.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { NutritionService } from './nutrition.service.js';

describe('meal persistence on disposable PostgreSQL', () => {
  let db: Awaited<ReturnType<typeof disposableDatabase>>;
  let service: NutritionService;
  beforeAll(async () => {
    db = await disposableDatabase();
    service = new NutritionService(db.client as PrismaService);
  }, 90000);
  afterAll(async () => {
    await db?.close();
  }, 30000);

  it('keeps reusable food private and independent of the logged meal', async () => {
    const user = await db.client.user.create({ data: { email: `${randomUUID()}@example.invalid` } });
    const other = await db.client.user.create({ data: { email: `${randomUUID()}@example.invalid` } });
    const entry = await service.create(user.id, { name: 'My lunch', mealType: 'LUNCH', calories: 280, proteinGrams: 18 }, true);
    await service.remove(user.id, entry.id);
    expect(await service.customFoods(user.id)).toEqual([{ id: 'custom:My lunch', name: 'My lunch', serving: '1 serving', kcal: 280, p: 18, c: 0, f: 0 }]);
    expect(await service.customFoods(other.id)).toEqual([]);
    await service.create(user.id, { name: 'My lunch', mealType: 'DINNER', calories: 300 }, true);
    expect(await service.customFoods(user.id)).toMatchObject([{ kcal: 300 }]);
  });

  it('isolates owners and recalculates fractional daily totals after changes', async () => {
    const user = await db.client.user.create({
      data: {
        email: `${randomUUID()}@example.invalid`,
        settings: { create: { timezone: 'Asia/Kolkata' } },
        nutritionTargets: {
          create: { calorieTarget: 2100, proteinTarget: 121.5 },
        },
      },
    });
    const other = await db.client.user.create({
      data: { email: `${randomUUID()}@example.invalid` },
    });
    const start = {
      mealType: 'LUNCH',
      consumedAt: '2026-01-04T18:30:00Z',
    } as const;
    expect(await service.dayEntries(user.id)).toEqual([]);
    const meal = await service.create(user.id, {
      ...start,
      foodId: 'dal',
      quantity: 1.75,
    });
    const snack = await service.create(user.id, {
      ...start,
      name: 'Snack',
      calories: 17.25,
    });
    const nextDay = await service.create(user.id, {
      ...start,
      consumedAt: '2026-01-05T18:30:00Z',
      foodId: 'rice',
    });
    await service.create(other.id, {
      ...start,
      name: 'Private',
      calories: 400,
    });
    expect(await service.daily(user.id, '2026-01-05')).toMatchObject({
      totals: { calories: 332.25, proteinGrams: 15.75 },
      targets: { calorieTarget: 2100, proteinTarget: 121.5 },
    });
    const history = await service.history(user.id, {});
    expect((await service.dayEntries(user.id, '2026-01-05')).map(row => row.id).sort())
      .toEqual([meal.id, snack.id].sort());
    expect(history[0].id).toBe(nextDay.id);
    expect(history.map((row) => row.id).sort()).toEqual(
      [meal.id, snack.id, nextDay.id].sort(),
    );
    await expect(service.detail(other.id, meal.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.edit(other.id, meal.id, { calories: 0 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(other.id, meal.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await service.edit(user.id, meal.id, { foodId: 'dal', quantity: 0.5 });
    expect(await service.detail(user.id, meal.id)).toMatchObject({
      quantity: 0.5,
      calories: 90,
      mealType: 'LUNCH',
    });
    await service.remove(user.id, snack.id);
    expect((await service.daily(user.id, '2026-01-05')).totals).toEqual({
      calories: 90,
      proteinGrams: 4.5,
      carbsGrams: 15,
      fatGrams: 1.5,
      fiberGrams: 3,
    });
  }, 60000);
});
