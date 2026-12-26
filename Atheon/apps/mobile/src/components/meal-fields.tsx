import React from 'react';
import { View } from 'react-native';
import { ScreenChip, ScreenLabel } from '@/components/journey-ui';
import { LogField } from '@/components/health-log-ui';
import { mealTypes, nutrients, type Form, type Meal, type MealType } from '@/services/health-log';

export function MealCategoryPicker({ value, onChange, disabled = false }: { value: MealType; onChange: (v: MealType) => void; disabled?: boolean }) {
  return <View style={{ gap: 6 }}><ScreenLabel>Meal</ScreenLabel><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
    {mealTypes.map(type => <ScreenChip key={type} label={type.toLowerCase()} active={value === type} disabled={disabled} onPress={() => onChange(type)} />)}
  </View></View>;
}
export function MealFields({ form, set, original }: { form: Form; set: (v: Form) => void; original?: Meal }) {
  return <>
    <LogField label="Food name (required)" value={form.name} onChange={name => set({ ...form, name })} text maxLength={200} />
    {(Object.keys(nutrients) as (keyof typeof nutrients)[]).map(key => <LogField key={key}
      label={`${nutrients[key]} (${key === 'calories' || original?.[key] != null ? 'required' : 'optional'})`} value={form[key]}
      onChange={v => set({ ...form, [key]: v })} />)}
  </>;
}
