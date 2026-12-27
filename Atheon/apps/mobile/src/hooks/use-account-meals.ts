import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_FOOD_DB, type FoodDbItem, type LoggedMealItem, type MealCategory } from '@/data/mock-data';
import { mealsApi } from '@/services/api-hooks';
import { accountDate } from '@/services/account-day';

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

export function useAccountMeals(token: string | undefined, date: string, timezone: string | null) {
  const scope = token && `${token}:${timezone ?? 'UTC'}:${date}`;
  const [items, setItems] = useState<LoggedMealItem[]>([]);
  const [loadedToken, setLoadedToken] = useState<string>();
  const [failure, setFailure] = useState<{ token: string; message: string }>();
  const [retry, setRetry] = useState(0);
  const [catalog, setCatalog] = useState<{ token: string; foods: FoodDbItem[] }>();
  const [catalogFailure, setCatalogFailure] = useState<{ token: string; message: string }>();
  const [catalogRevision, setCatalogRevision] = useState(0);
  const reloadCatalog = useCallback(() => setCatalogRevision(n => n + 1), []);
  useEffect(() => {
    if (!token) return;
    let current = true;
    mealsApi.customFoods(token).then(foods => {
      if (current) { setCatalog({ token, foods }); setCatalogFailure(undefined); }
    }).catch((err: Error) => { if (current) setCatalogFailure({ token, message: err.message }); });
    return () => { current = false; };
  }, [token, catalogRevision]);
  const active = useRef<string>(undefined);
  useEffect(() => {
    let current = true;
    active.current = scope;
    if (token) {
      mealsApi.today(token, date).then(rows => {
        if (current) { setFailure(undefined); setItems(rows.map(toItem)); setLoadedToken(scope); }
      }).catch((err: Error) => { if (current) setFailure({ token: scope!, message: err.message }); });
    }
    return () => { current = false; active.current = undefined; };
  }, [token, retry, date, scope]);
  const reloadMeals = useCallback(() => { setFailure(undefined); setLoadedToken(undefined); setRetry(n => n + 1); }, []);
  const ready = !!scope && loadedToken === scope;
  async function addMealItem(item: Omit<LoggedMealItem, 'id'>, saveToCatalog = false) {
    if (!token || !ready) throw new Error('Load your meal log before adding an entry.');
    const row = await mealsApi.add(token, { mealType: types[item.category], name: item.name,
      quantityUnit: item.serving || undefined, consumedAt: item.consumedAt, calories: item.kcal,
      proteinGrams: item.p, carbsGrams: item.c, fatGrams: item.f }, saveToCatalog);
    if (saveToCatalog) reloadCatalog();
    if (active.current === scope && date === accountDate(timezone, Date.parse(row.consumedAt))) setItems(prev => [...prev, toItem(row)]);
  }
  async function removeMealItem(id: string) {
    if (!token || !ready) throw new Error('Load your meal log before deleting an entry.');
    await mealsApi.remove(token, id);
    if (active.current === scope) setItems(prev => prev.filter(item => item.id !== id));
  }
  return { foodDb: [...(catalog && catalog.token === token ? catalog.foods : []), ...INITIAL_FOOD_DB],
    catalogError: catalogFailure && catalogFailure.token === token ? catalogFailure.message : '', reloadCatalog,
    loggedMeals: ready ? items : [], mealsReady: ready, mealsError: failure && failure.token === scope ? failure.message : '', reloadMeals, addMealItem, removeMealItem };
}
