import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle } from '@/components/journey-ui';
import { LogField, Notice, ReadState, useLogAction, useLogRead, writeJson } from '@/components/health-log-ui';
import { MealCategoryPicker, MealFields } from '@/components/meal-fields';
import { useAccount } from '@/context/account-context';
import { catalogMeal, manualMeal, type Food, type Form, type MealType } from '@/services/health-log';

export default function FoodSearch() {
  const { request } = useAccount();
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [type, setType] = useState<MealType>('DINNER');
  const [selected, select] = useState<Food | null>(null);
  const [servings, setServings] = useState('1');
  const [custom, setCustom] = useState(false);
  const [form, setForm] = useState<Form>({});
  const action = useLogAction();
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const foods = useLogRead<Food[]>(`/food/search${term ? `?q=${encodeURIComponent(term)}` : ''}`);
  function save() {
    void action.run(async () => {
      let entry;
      if (custom) entry = manualMeal(form, type);
      else {
        if (!selected) throw new Error('Choose a food first.');
        entry = catalogMeal(selected.id, servings, type);
      }
      const meal = await request<{ name: string }>('/meals', writeJson(entry));
      setCustom(false); setForm({}); select(null); setServings('1');
      return `${meal.name} logged as ${type.toLowerCase()}.`;
    });
  }
  return <JourneyShell stepNumber="10">
    <ScreenTitle>Food journal</ScreenTitle>
    <Notice text={action.status} />
    {custom || selected ? <ScreenCard style={{ gap: 10 }}>
      <ScreenLabel>{custom ? 'Manual entry · whole-entry totals' : selected!.name}</ScreenLabel>
      <MealCategoryPicker value={type} onChange={setType} disabled={action.busy} />
      {custom ? <MealFields form={form} set={setForm} /> : <>
        <ScreenSub>{selected!.quantityUnit} · {selected!.calories} kcal per serving (estimated)</ScreenSub>
        <LogField label="Number of servings" value={servings} onChange={setServings} />
      </>}
      <GameButton label={action.busy ? 'Logging…' : 'Log meal'} onPress={save} disabled={action.busy} />
      <GameButton label="Cancel" tone="neutral" onPress={() => { setCustom(false); select(null); }} disabled={action.busy} />
    </ScreenCard> : <>
      <LogField text label="Search food catalog" value={query} onChange={setQuery} maxLength={100} placeholder="Paneer, roti, dal…" />
      <GameButton label="Enter food manually" tone="neutral" onPress={() => setCustom(true)} />
      {query.trim() !== term ? <ScreenSub>Searching…</ScreenSub> : <>
        <ReadState state={foods} />
        {foods.data?.length === 0 && <ScreenSub>No matches. Try another name or enter a food manually.</ScreenSub>}
        {foods.data?.map(item => <ScreenCard key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <ScreenLabel>{item.name}</ScreenLabel>
            <ScreenSub>{item.quantityUnit} · {item.calories} kcal (estimated)</ScreenSub>
            <ScreenSub>P {item.proteinGrams} g · C {item.carbsGrams} g · F {item.fatGrams} g</ScreenSub>
          </View>
          <GameButton label="Choose" style={{ width: 'auto' }} accessibilityLabel={`Choose ${item.name}`} onPress={() => { select(item); setServings('1'); }} />
        </ScreenCard>)}
      </>}
    </>}
    <GameButton label="View daily nutrition" tone="neutral" onPress={() => router.push('/nutrition')} />
  </JourneyShell>;
}
