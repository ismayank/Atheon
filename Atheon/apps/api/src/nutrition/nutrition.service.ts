import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { NutritionEntry } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dayWindow } from '../common/day-window.js';
import { foodCatalog } from './food-catalog.js';
import type {
  CreateMealDto,
  MealHistoryDto,
  UpdateMealDto,
} from './nutrition.dto.js';

const nutrients = [
  'calories',
  'proteinGrams',
  'carbsGrams',
  'fatGrams',
  'fiberGrams',
] as const;
const summedFields = {
  calories: true,
  proteinGrams: true,
  carbsGrams: true,
  fatGrams: true,
  fiberGrams: true,
} as const;

function foodData(input: UpdateMealDto) {
  const {
    foodId,
    name,
    quantity,
    quantityUnit,
    calories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
  } = input;
  if (foodId === undefined) {
    return {
      name,
      quantity,
      quantityUnit,
      calories,
      proteinGrams,
      carbsGrams,
      fatGrams,
      fiberGrams,
    };
  }
  if (
    [name, quantityUnit, ...nutrients.map((key) => input[key])].some(
      (value) => value !== undefined,
    )
  ) {
    throw new BadRequestException(
      'Catalog entries accept quantity, not custom serving units or nutrient values.',
    );
  }
  const food = foodCatalog.find((item) => item.id === foodId);
  if (!food) throw new BadRequestException('Unknown foodId.');
  const portions = quantity ?? 1;
  const scale = (key: (typeof nutrients)[number]) => {
    // Multiply integer hundredths before rounding once to the column precision.
    const value =
      Math.round(
        (Math.round(food[key] * 100) * Math.round(portions * 100)) / 100,
      ) / 100;
    if (value > 999999.99)
      throw new BadRequestException('Serving total is too large.');
    return value;
  };
  return {
    name: food.name,
    quantity: portions,
    quantityUnit: food.quantityUnit,
    calories: scale('calories'),
    proteinGrams: scale('proteinGrams'),
    carbsGrams: scale('carbsGrams'),
    fatGrams: scale('fatGrams'),
    fiberGrams: scale('fiberGrams'),
  };
}

function mealResponse(entry: NutritionEntry) {
  return {
    id: entry.id,
    name: entry.name,
    mealType: entry.mealType,
    consumedAt: entry.consumedAt,
    quantity: entry.quantity?.toNumber() ?? null,
    quantityUnit: entry.quantityUnit,
    calories: entry.calories?.toNumber() ?? null,
    proteinGrams: entry.proteinGrams?.toNumber() ?? null,
    carbsGrams: entry.carbsGrams?.toNumber() ?? null,
    fatGrams: entry.fatGrams?.toNumber() ?? null,
    fiberGrams: entry.fiberGrams?.toNumber() ?? null,
  };
}

@Injectable()
export class NutritionService {
  constructor(private readonly prisma: PrismaService) {}

  search(q?: string) {
    const text = q?.toLowerCase() ?? '';
    return foodCatalog.filter(
      (food) =>
        food.name.toLowerCase().includes(text) || food.id.includes(text),
    );
  }

  async customFoods(userId: string) {
    const foods = await this.prisma.customFood.findMany({ where: { userId }, orderBy: { name: 'asc' } });
    return foods.map(({ name, serving, kcal, p, c, f }) => ({
      id: `custom:${name}`, name, serving, kcal: kcal.toNumber(), p: p.toNumber(), c: c.toNumber(), f: f.toNumber(),
    }));
  }

  async create(userId: string, dto: CreateMealDto, saveToCatalog = false) {
    const data = foodData(dto);
    if (data.name === undefined || data.calories === undefined) {
      throw new BadRequestException(
        'Provide foodId or a manual name and total calories.',
      );
    }
    const entry = this.prisma.nutritionEntry.create({
        data: {
          ...data,
          name: data.name,
          userId,
          mealType: dto.mealType,
          consumedAt: dto.consumedAt ? new Date(dto.consumedAt) : new Date(),
        },
      });
    if (!saveToCatalog) return mealResponse(await entry);
    const { name, calories: kcal } = data;
    const values = { serving: data.quantityUnit ?? '1 serving', kcal, p: data.proteinGrams ?? 0, c: data.carbsGrams ?? 0, f: data.fatGrams ?? 0 };
    const [logged] = await this.prisma.$transaction([entry, this.prisma.customFood.upsert({
      where: { userId_name: { userId, name } }, create: { userId, name, ...values }, update: values,
    })]);
    return mealResponse(logged);
  }

  async history(userId: string, { limit = 50, offset = 0 }: MealHistoryDto) {
    const rows = await this.prisma.nutritionEntry.findMany({
      where: { userId },
      take: limit,
      skip: offset,
      orderBy: [{ consumedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(mealResponse);
  }

  async detail(userId: string, id: string) {
    const row = await this.prisma.nutritionEntry.findUnique({
      where: { id, userId },
    });
    if (!row) throw new NotFoundException('Meal not found.');
    return mealResponse(row);
  }

  async edit(userId: string, id: string, dto: UpdateMealDto) {
    if (!Object.values(dto).some((value) => value !== undefined))
      throw new BadRequestException('Empty meal patch.');
    const [row] = await this.prisma.nutritionEntry.updateManyAndReturn({
      where: { id, userId },
      data: {
        ...foodData(dto),
        mealType: dto.mealType,
        consumedAt: dto.consumedAt ? new Date(dto.consumedAt) : undefined,
      },
    });
    if (!row) throw new NotFoundException('Meal not found.');
    return mealResponse(row);
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.nutritionEntry.deleteMany({
      where: { id, userId },
    });
    if (!count) throw new NotFoundException('Meal not found.');
  }

  private async accountDay(userId: string, requested?: string) {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    return dayWindow(requested, settings?.timezone ?? null);
  }

  async dayEntries(userId: string, requested?: string) {
    const { start, end } = await this.accountDay(userId, requested);
    const rows = await this.prisma.nutritionEntry.findMany({
      where: { userId, consumedAt: { gte: start, lt: end } },
      orderBy: [{ consumedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(mealResponse);
  }

  async daily(userId: string, requested?: string) {
    const { date, start, end } = await this.accountDay(userId, requested);
    const [{ _sum: sum }, targets] = await Promise.all([
      this.prisma.nutritionEntry.aggregate({
        where: { userId, consumedAt: { gte: start, lt: end } },
        _sum: summedFields,
      }),
      this.prisma.nutritionTargets.findUnique({
        where: { userId },
        select: {
          calorieTarget: true,
          proteinTarget: true,
          carbTarget: true,
          fatTarget: true,
        },
      }),
    ]);
    return {
      date,
      totals: {
        calories: sum.calories?.toNumber() ?? 0,
        proteinGrams: sum.proteinGrams?.toNumber() ?? 0,
        carbsGrams: sum.carbsGrams?.toNumber() ?? 0,
        fatGrams: sum.fatGrams?.toNumber() ?? 0,
        fiberGrams: sum.fiberGrams?.toNumber() ?? 0,
      },
      targets: targets && {
        calorieTarget: targets.calorieTarget,
        proteinTarget: targets.proteinTarget?.toNumber() ?? null,
        carbTarget: targets.carbTarget?.toNumber() ?? null,
        fatTarget: targets.fatTarget?.toNumber() ?? null,
      },
    };
  }
}
