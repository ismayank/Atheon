import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, KeyValueRow, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, ScreenTitle, StatHero } from '@/components/journey-ui';
import { DayNav, Notice, Pager, ReadState, useLogAction, useLogPage, useLogRead, writeJson } from '@/components/health-log-ui';
import { MealCategoryPicker, MealFields } from '@/components/meal-fields';
import { useAccount } from '@/context/account-context';
import { manualMeal, nutrients, type DailyNutrition, type Form, type Meal, type MealType } from '@/services/health-log';

export default function Nutrition() {
  const { request } = useAccount();
  const [date, setDate] = useState('');
  const daily = useLogRead<DailyNutrition>(`/nutrition/daily${date ? `?date=${date}` : ''}`);
  const history = useLogPage<Meal>('/meals');
  const [editor, setEditor] = useState<Meal | null>(null);
  const [remove, setRemove] = useState<Meal | null>(null);
  const [form, setForm] = useState<Form>({});
  const [type, setType] = useState<MealType>('OTHER');
  const action = useLogAction();
  const day = daily.data;
  function edit(meal: Meal) {
    setRemove(null); setEditor(meal); setType(meal.mealType);
    setForm(Object.fromEntries(Object.entries(meal).map(([k, v]) => [k, v == null ? '' : String(v)])));
  }
  function save() {
    void action.run(async () => {
      if (!editor) throw new Error('Choose an entry.');
      const data = manualMeal(form, type);
      // The API permits partial updates but not clearing a recorded nutrient to null.
      for (const key of Object.keys(nutrients) as (keyof typeof nutrients)[]) {
        if (editor[key] != null && !form[key]?.trim()) throw new Error(`Provide ${nutrients[key]} or keep the original value.`);
      }
      await request(`/meals/${editor.id}`, writeJson(data, 'PATCH'));
      setEditor(null); history.reset(); daily.refresh();
      return 'Meal updated.';
    });
  }
  function confirmRemoval(meal: Meal) {
    void action.run(async () => {
      await request(`/meals/${meal.id}`, { method: 'DELETE' });
      setRemove(null); history.reset(); daily.refresh();
      return `${meal.name} removed.`;
    });
  }
  return <JourneyShell stepNumber="11">
    <ScreenTitle>Daily nutrition</ScreenTitle>
    <GameButton label="Find or enter food" onPress={() => router.push('/foodsearch')} />
    <ReadState state={daily} />
    {day && <ScreenCard style={{ gap: 8 }}>
      <ScreenLabel>{day.date}</ScreenLabel>
      <StatHero value={String(day.totals.calories)} unit={day.targets?.calorieTarget == null ? 'kcal' : `of ${day.targets.calorieTarget} kcal`} />
      {([['Protein', 'proteinGrams', 'proteinTarget'], ['Carbs', 'carbsGrams', 'carbTarget'], ['Fat', 'fatGrams', 'fatTarget']] as const)
        .map(([label, k, t]) => <KeyValueRow key={k} label={label} value={`${day.totals[k]}${day.targets?.[t] == null ? '' : ` / ${day.targets[t]}`} g`} />)}
      <KeyValueRow label="Fiber" value={`${day.totals.fiberGrams} g`} />
      <DayNav date={day.date} selected={date} set={setDate} />
    </ScreenCard>}
    <GameButton label="Voice meal log" onPress={() => router.push({ pathname: '/voicelog', params: { mode: 'food' } })} tone="neutral" />
    <ScreenLabel>Meal history · all days</ScreenLabel>
    <Notice text={action.status} />
    <ReadState state={history} />
    {history.rows?.length === 0 && <ScreenSub>No meals logged yet.</ScreenSub>}
    {history.rows?.map(meal => <ScreenCard key={meal.id} style={{ gap: 8 }}>
      <ScreenLabel>{meal.name} · {meal.mealType.toLowerCase()}</ScreenLabel>
      <ScreenSub>{new Date(meal.consumedAt).toLocaleString()} · {meal.calories ?? '—'} kcal
        {meal.quantity != null ? ` · ${meal.quantity} × ${meal.quantityUnit || 'serving'}` : ''}</ScreenSub>
      <ScreenSub>P {meal.proteinGrams ?? '—'} g · C {meal.carbsGrams ?? '—'} g · F {meal.fatGrams ?? '—'} g · Fiber {meal.fiberGrams ?? '—'} g</ScreenSub>
      {editor?.id === meal.id ? <>
        <MealCategoryPicker value={type} onChange={setType} disabled={action.busy} />
        <MealFields form={form} set={setForm} original={editor} />
        <GameButton label="Save changes" disabled={action.busy} onPress={save} />
        <GameButton label="Cancel" tone="neutral" disabled={action.busy} onPress={() => setEditor(null)} />
      </> : remove?.id === meal.id ? <>
        <ScreenSub>Remove this meal from your journal?</ScreenSub>
        <GameButton label="Confirm removal" tone="berry" disabled={action.busy} onPress={() => confirmRemoval(meal)} />
        <GameButton label="Keep meal" tone="neutral" disabled={action.busy} onPress={() => setRemove(null)} />
      </> : <View style={{ flexDirection: 'row', gap: 8 }}>
        <ScreenChip label="Edit" disabled={action.busy} onPress={() => edit(meal)} />
        <ScreenChip label="Remove" disabled={action.busy} onPress={() => { setRemove(meal); setEditor(null); }} />
      </View>}
    </ScreenCard>)}
    <Pager state={history} />
  </JourneyShell>;
}
