import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/app-icon';
import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { MealCategory } from '@/data/mock-data';

const CATEGORIES: MealCategory[] = ['Breakfast', 'Lunch', 'Evening snack', 'Dinner', 'Post-workout'];

export default function IndianFoodSearchScreen() {
  const router = useRouter();
  const { foodDb, addCustomFood, addMealItem } = useJourney();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MealCategory>('Dinner');
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return foodDb;
    return foodDb.filter((f) => f.name.toLowerCase().includes(q));
  }, [foodDb, query]);

  const handleSaveCustom = () => {
    const name = customName.trim();
    if (!name) return;
    const kcal = Math.max(10, Number(customKcal) || 200);
    const p = Math.max(0, Number(customProtein) || 10);
    addCustomFood({ name, serving: '1 serving', kcal, p, c: Math.round(kcal * 0.1), f: Math.round(kcal * 0.03) });
    addMealItem({ category, name, serving: '1 serving', kcal, p, c: Math.round(kcal * 0.1), f: Math.round(kcal * 0.03), source: 'manual' });
    setLastAdded(name);
    setCustomName('');
    setCustomKcal('');
    setCustomProtein('');
    setCreating(false);
  };

  return (
    <JourneyShell stepNumber="10">
      <ScreenTopRow left="Indian food DB" right={category} />

      <View style={styles.field}>
        <AppIcon name="search" size={16} color={JourneyColors.textMuted} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search paneer, roti, dal, eggs..."
          placeholderTextColor={JourneyColors.textSubtle}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.chips}>
        {CATEGORIES.map((tag) => (
          <ScreenChip
            key={tag}
            label={tag}
            active={category === tag}
            color={JourneyColors.amber}
            onPress={() => setCategory(tag)}
          />
        ))}
      </View>

      {creating ? (
        <ScreenCard style={{ gap: 8 }}>
          <TextInput
            style={styles.formInput}
            value={customName}
            onChangeText={setCustomName}
            placeholder="Custom food name"
            placeholderTextColor={JourneyColors.textSubtle}
          />
          <View style={styles.formRow}>
            <TextInput
              style={[styles.formInput, { flex: 1 }]}
              value={customKcal}
              onChangeText={setCustomKcal}
              placeholder="kcal (e.g. 280)"
              placeholderTextColor={JourneyColors.textSubtle}
              keyboardType="number-pad"
            />
            <TextInput
              style={[styles.formInput, { flex: 1 }]}
              value={customProtein}
              onChangeText={setCustomProtein}
              placeholder="Protein g (e.g. 18)"
              placeholderTextColor={JourneyColors.textSubtle}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.formBtns}>
            <Pressable onPress={() => setCreating(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSaveCustom} style={styles.saveBtn}>
              <Text style={styles.saveText}>Add & Log</Text>
            </Pressable>
          </View>
        </ScreenCard>
      ) : (
        <Pressable onPress={() => setCreating(true)} style={styles.addCustomBtn}>
          <Text style={styles.addCustomText}>+ Create custom food</Text>
        </Pressable>
      )}

      <ScreenCard style={{ paddingVertical: 6 }}>
        {filtered.map((item, idx) => (
          <Pressable
            key={item.id}
            onPress={() => {
              addMealItem({
                category,
                name: item.name,
                serving: item.serving,
                kcal: item.kcal,
                p: item.p,
                c: item.c,
                f: item.f,
                source: 'search',
              });
              setLastAdded(item.name);
            }}
            style={({ pressed }) => [
              styles.resRow,
              idx > 0 && styles.resBorder,
              pressed && styles.pressed,
            ]}>
            <View>
              <Text style={styles.resName}>{item.name}</Text>
              <Text style={styles.resServing}>
                {item.serving} · P {item.p}g · C {item.c}g · F {item.f}g
              </Text>
            </View>
            <View style={styles.resRight}>
              <Text style={styles.resKcal}>{item.kcal} kcal</Text>
              {lastAdded === item.name ? (
                <Text style={styles.addedTag}>Added to {category}</Text>
              ) : (
                <Text style={styles.tapTag}>+ Add</Text>
              )}
            </View>
          </Pressable>
        ))}
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="View Daily Nutrition" onPress={() => router.push('/nutrition')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.card,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
    padding: 0,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  addCustomBtn: {
    paddingVertical: 10,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: JourneyColors.borderStrong,
    alignItems: 'center',
  },
  addCustomText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: JourneyColors.amber,
  },
  formInput: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: JourneyRadii.s,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    color: JourneyColors.text,
    fontSize: 13,
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
    borderColor: JourneyColors.border,
  },
  cancelText: {
    color: JourneyColors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.amber,
  },
  saveText: {
    color: '#0E1230',
    fontSize: 12,
    fontWeight: '700',
  },
  resRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
  },
  resBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: JourneyColors.border,
  },
  resName: {
    fontSize: 14,
    fontWeight: '600',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  resServing: {
    fontSize: 11,
    color: JourneyColors.textSubtle,
    marginTop: 2,
    fontFamily: JourneyFonts.mono,
  },
  resRight: {
    alignItems: 'flex-end',
  },
  resKcal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.mono,
  },
  addedTag: {
    fontSize: 10,
    color: JourneyColors.emerald,
    fontFamily: JourneyFonts.mono,
    marginTop: 2,
  },
  tapTag: {
    fontSize: 10.5,
    color: JourneyColors.amber,
    fontWeight: '600',
    marginTop: 2,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
  pressed: {
    opacity: 0.72,
  },
});
