import { useCallback, useEffect, useRef, useState } from 'react';
import type { LoggedMealItem, MealCategory } from '@/data/mock-data';
import { mealsApi } from '@/services/api-hooks';

type Row = Awaited<ReturnType<typeof mealsApi.add>>;
const categories: Record<Row['mealType'], MealCategory> = {
  BREAKFAST: 'Breakfast', LUNCH: 'Lunch', DINNER: 'Dinner', SNACK: 'Evening snack', OTHER: 'Post-workout',
};
const types: Record<MealCategory, Row['mealType']> = {
  Breakfast: 'BREAKFAST', Lunch: 'LUNCH', Dinner: 'DINNER', 'Evening snack': 'SNACK', 'Post-workout': 'OTHER',
};
function toItem(row: Row): LoggedMealItem {
  return { id: row.id, category: categories[row.mealType], name: row.name, consumedAt: row.consumedAt,
    serving: row.quantityUnit ?? '', kcal: row.calories ?? 0, p: row.proteinGrams ?? 0,
    c: row.carbsGrams ?? 0, f: row.fatGrams ?? 0 };
}

export function useAccountMeals(token: string | undefined) {
  const [items, setItems] = useState<LoggedMealItem[]>([]);
  const [loadedToken, setLoadedToken] = useState<string>();
  const [failure, setFailure] = useState<{ token: string; message: string }>();
  const [retry, setRetry] = useState(0);
  const active = useRef<string>(undefined);
  useEffect(() => {
    let current = true;
    active.current = token;
    if (token) {
      mealsApi.today(token).then(rows => {
        if (current) { setFailure(undefined); setItems(rows.map(toItem)); setLoadedToken(token); }
      }).catch((err: Error) => { if (current) setFailure({ token, message: err.message }); });
    }
    return () => { current = false; active.current = undefined; };
  }, [token, retry]);
  const reloadMeals = useCallback(() => { setFailure(undefined); setLoadedToken(undefined); setRetry(n => n + 1); }, []);
  const ready = !!token && loadedToken === token;
  async function addMealItem(item: Omit<LoggedMealItem, 'id'>) {
    if (!token || !ready) throw new Error('Load your meal log before adding an entry.');
    const row = await mealsApi.add(token, { mealType: types[item.category], name: item.name,
      quantityUnit: item.serving || undefined, consumedAt: item.consumedAt, calories: item.kcal,
      proteinGrams: item.p, carbsGrams: item.c, fatGrams: item.f });
    if (active.current === token) setItems(prev => [...prev, toItem(row)]);
  }
  async function removeMealItem(id: string) {
    if (!token || !ready) throw new Error('Load your meal log before deleting an entry.');
    await mealsApi.remove(token, id);
    if (active.current === token) setItems(prev => prev.filter(item => item.id !== id));
  }
  return { loggedMeals: ready ? items : [], mealsReady: ready, mealsError: failure && failure.token === token ? failure.message : '', reloadMeals, addMealItem, removeMealItem };
}
