import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/app-icon';
import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { MealCategory } from '@/data/mock-data';

const CATEGORIES: MealCategory[] = ['Breakfast', 'Lunch', 'Evening snack', 'Dinner', 'Post-workout'];

export default function IndianFoodSearchScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { foodDb, addMealItem, catalogError, reloadCatalog } = useJourney();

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

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function log(item: Parameters<typeof addMealItem>[0], saveToCatalog = false) {
    setError('');
    setSaving(true);
    try {
      await addMealItem(item, saveToCatalog);
      setLastAdded(item.name);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log food.');
      return false;
    } finally {
      setSaving(false);
    }
  }
  const handleSaveCustom = async () => {
    const name = customName.trim();
    const kcal = Number(customKcal), p = Number(customProtein);
    if (!name || !customKcal.trim() || !customProtein.trim() || !Number.isFinite(kcal) || !Number.isFinite(p) || kcal < 0 || p < 0) {
      setError('Enter a food name, calories and protein in grams (zero is valid).');
      return;
    }
    const item = { name, serving: '1 serving', kcal, p, c: 0, f: 0 };
    if (!await log({ ...item, category, source: 'manual' }, true)) return;
    setCustomName('');
    setCustomKcal('');
    setCustomProtein('');
    setCreating(false);
  };

  return (
    <JourneyShell stepNumber="10">
      <ScreenTopRow
        left="Indian food DB"
        right={category}
        icon={<PixelIcon name="protein" size={13} color={palette.textSecondary} />}
      />

      <View style={[styles.field, { borderColor: palette.border, backgroundColor: palette.card }]}>
        <AppIcon name="search" size={16} color={palette.textSecondary} />
        <TextInput
          style={[styles.input, { color: palette.textPrimary }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search paneer, roti, dal, eggs..."
          placeholderTextColor={palette.textSecondary}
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
            onPress={() => setCategory(tag)}
          />
        ))}
      </View>

      {error ? <Text accessibilityRole="alert" style={{color: palette.textPrimary}}>{error}</Text> : null}
      {catalogError ? <>
        <Text accessibilityRole="alert" style={{ color: palette.textPrimary }}>Custom foods unavailable: {catalogError}</Text>
        <ScreenChip label="Reload custom foods" onPress={reloadCatalog} />
      </> : null}
      {creating ? (
        <ScreenCard style={{ gap: 8 }}>
          <TextInput
            style={[styles.formInput, { backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
            value={customName}
            onChangeText={setCustomName}
            placeholder="Custom food name"
            placeholderTextColor={palette.textSecondary}
          />
          <View style={styles.formRow}>
            <TextInput
              style={[styles.formInput, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
              value={customKcal}
              onChangeText={setCustomKcal}
              placeholder="kcal (e.g. 280)"
              placeholderTextColor={palette.textSecondary}
              keyboardType="number-pad"
            />
            <TextInput
              style={[styles.formInput, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
              value={customProtein}
              onChangeText={setCustomProtein}
              placeholder="Protein g (e.g. 18)"
              placeholderTextColor={palette.textSecondary}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.formBtns}>
            <Pressable
              onPress={() => setCreating(false)}
              style={[styles.cancelBtn, { borderColor: palette.border }]}>
              <Text style={[styles.cancelText, { color: palette.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={saving} onPress={handleSaveCustom}
              style={[styles.saveBtn, { backgroundColor: palette.accent }]}>
              <Text style={[styles.saveText, { color: palette.onAccent }]}>Add &amp; Log</Text>
            </Pressable>
          </View>
        </ScreenCard>
      ) : (
        <Pressable
          onPress={() => setCreating(true)}
          style={[styles.addCustomBtn, { borderColor: palette.borderStrong }]}>
          <Text style={[styles.addCustomText, { color: palette.textPrimary }]}>+ Create custom food</Text>
        </Pressable>
      )}

      <ScreenCard style={{ paddingVertical: 6 }}>
        {filtered.map((item, idx) => (
          <Pressable
            key={item.id}
            disabled={saving}
            onPress={() => {
              void log({
                category,
                name: item.name,
                serving: item.serving,
                kcal: item.kcal,
                p: item.p,
                c: item.c,
                f: item.f,
                source: 'search',
              });
            }}
            style={({ pressed }) => [
              styles.resRow,
              idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
              pressed && styles.pressed,
            ]}>
            <View>
              <Text style={[styles.resName, { color: palette.textPrimary }]}>{item.name}</Text>
              <Text style={[styles.resServing, { color: palette.textSecondary }]}>
                {item.serving} · P {item.p}g · C {item.c}g · F {item.f}g
              </Text>
            </View>
            <View style={styles.resRight}>
              <Text style={[styles.resKcal, { color: palette.textPrimary }]}>{item.kcal} kcal</Text>
              {lastAdded === item.name ? (
                <Text style={[styles.addedTag, { color: palette.textPrimary }]}>Added to {category}</Text>
              ) : (
                <Text style={[styles.tapTag, { color: palette.textSecondary }]}>+ Add</Text>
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
    borderRadius: JourneyRadii.pill,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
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
    alignItems: 'center',
  },
  addCustomText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  formInput: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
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
  },
  cancelText: {
    fontSize: 12,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
  },
  saveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
  },
  resName: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  resServing: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: JourneyFonts.mono,
  },
  resRight: {
    alignItems: 'flex-end',
  },
  resKcal: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  addedTag: {
    fontSize: 10,
    fontFamily: JourneyFonts.mono,
    marginTop: 2,
  },
  tapTag: {
    fontSize: 10.5,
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
