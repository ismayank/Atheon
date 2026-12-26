import React from 'react';
import { View } from 'react-native';
import { ScreenChip, ScreenLabel } from '@/components/journey-ui';
import { LogField } from '@/components/health-log-ui';
import { mealTypes, nutrients, type Form, type MealType } from '@/services/health-log';

export function MealCategoryPicker({ value, onChange }: { value: MealType; onChange: (v: MealType) => void }) {
  return <View style={{ gap: 6 }}><ScreenLabel>Meal</ScreenLabel><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
    {mealTypes.map(type => <ScreenChip key={type} label={type.toLowerCase()} active={value === type} onPress={() => onChange(type)} />)}
  </View></View>;
}
export function MealFields({ form, set }: { form: Form; set: (v: Form) => void }) {
  return <>
    <LogField label="Food name" value={form.name} onChange={name => set({ ...form, name })} text maxLength={200} />
    {Object.entries(nutrients).map(([key, label]) => <LogField key={key} label={label} value={form[key]}
      placeholder={key === 'calories' ? 'Required' : 'Optional'} onChange={v => set({ ...form, [key]: v })} />)}
  </>;
}
