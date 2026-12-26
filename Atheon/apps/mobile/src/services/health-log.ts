export const mealTypes = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'OTHER'] as const;
export type MealType = (typeof mealTypes)[number];
export const nutrients = {
  calories: 'Energy (kcal)', proteinGrams: 'Protein (g)', carbsGrams: 'Carbohydrates (g)',
  fatGrams: 'Fat (g)', fiberGrams: 'Fiber (g)',
} as const;
type Nutrient = keyof typeof nutrients;
export type Food = { id: string; name: string; quantityUnit: string } & Record<Nutrient, number>;
export type Meal = {
  id: string; name: string; mealType: MealType; consumedAt: string; quantity: number | null; quantityUnit: string | null;
} & Record<Nutrient, number | null>;
export type DailyNutrition = {
  date: string; totals: Record<Nutrient, number>;
  targets: Record<'calorieTarget' | 'proteinTarget' | 'carbTarget' | 'fatTarget', number | null> | null;
};
export type Form = Record<string, string>;
export type Hydration = { id: string; amountMl: number; recordedAt: string; source: string };
export type WaterDaily = { date: string; totalMl: number | null; count: number };
export type Activity = { steps: number | null; activeCalories: number | null; distanceMeters: number | null; source: string };
export type ActivityDay = { date: string; activity: Activity | null };
export type Recovery = { date: string; sleepMinutes: number | null; soreness: number | null; source: string };
export const bodyFields = {
  weightKg: 'Weight (kg)', bodyFatPct: 'Body fat (%)', chestCm: 'Chest (cm)', waistCm: 'Waist (cm)', hipsCm: 'Hips (cm)',
} as const;
export type BodyMetric = { id: string; recordedAt: string; notes: string | null } & Record<keyof typeof bodyFields, number | null>;

export function numberField(raw: string | undefined, label: string, min: number, max: number, integer = false) {
  const value = raw?.trim();
  if (!value) return undefined;
  if (!(integer ? /^\d+$/ : /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/).test(value) || Number(value) < min || Number(value) > max) {
    throw new Error(`${label}: enter ${integer ? 'a whole number' : 'a number (up to two decimal places)'} from ${min} to ${max}.`);
  }
  return Number(value);
}

export function manualMeal(form: Form, mealType: MealType) {
  const name = form.name?.trim();
  if (!name || name.length > 200) throw new Error('Enter a food name (up to 200 characters).');
  const values = Object.fromEntries(Object.entries(nutrients).map(([key, label]) =>
    [key, numberField(form[key], label, 0, 999999.99)]));
  if (values.calories === undefined) throw new Error('Enter the calories for the whole entry.');
  return { mealType, name, ...values };
}

export function catalogMeal(foodId: string, servings: string, mealType: MealType) {
  const quantity = numberField(servings, 'Servings', 0.01, 999999.99);
  if (!foodId || quantity === undefined) throw new Error('Choose a food and enter the number of servings.');
  return { mealType, foodId, quantity };
}

export function recoveryEntry(minutes: string, soreness: string, date: string) {
  const sleepMinutes = numberField(minutes, 'Sleep minutes', 0, 1440, true);
  const score = numberField(soreness, 'Soreness', 0, 10, true);
  if (score === undefined && sleepMinutes === undefined) throw new Error('Enter sleep duration or soreness.');
  if (date) {
    const parsed = new Date(`${date}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new Error('Use a valid YYYY-MM-DD check-in date.');
    }
  }
  return { sleepMinutes, soreness: score, date: date || undefined };
}

export function bodyEntry(form: Form) {
  const values = Object.fromEntries(Object.entries(bodyFields).map(([key, label]) => [
    key, numberField(form[key], label, key === 'bodyFatPct' ? 0 : 0.01, key === 'bodyFatPct' ? 100 : 9999.99),
  ]));
  if (!Object.values(values).some(v => v !== undefined)) throw new Error('Enter at least one body measurement.');
  return { ...values, notes: form.notes?.trim() || undefined };
}

export function deviceActivity(result: {
  state: string; message?: string; summary?: { source: 'health-connect' | 'healthkit' | 'none'; steps: number | null; activeCalories: number | null; date?: string };
}) {
  if (result.state !== 'granted') throw new Error(result.message || 'Health data access is not available.');
  const s = result.summary;
  if (!s || s.source === 'none' || s.steps == null || !Number.isSafeInteger(s.steps) || s.steps < 0) {
    throw new Error('No readable step count for today. Check health permissions and device records, or enter a manual total.');
  }
  return { source: s.source, date: s.date, steps: s.steps, activeCalories: s.activeCalories ?? undefined };
}

type SavedSteps = { date: string; steps: number };
export async function syncMeasuredSteps(
  read: () => Promise<Parameters<typeof deviceActivity>[0]>,
  request: <T>(path: string, options: RequestInit) => Promise<T>,
) {
  const entry = deviceActivity(await read());
  return request<SavedSteps>('/activity/sync', { method: 'POST', body: JSON.stringify(entry) });
}

export function shiftDay(date: string, days: number) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}
