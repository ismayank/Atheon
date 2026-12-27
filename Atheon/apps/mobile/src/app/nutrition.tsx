import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  MacroRow,
  ProgressBar,
  ScreenCard,
  ScreenLabel,
  ScreenTopRow,
  StatHero,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { sarvamAi } from '@/services/sarvam-ai';

export default function DailyNutritionScreen() {
  const router = useRouter();
  const { targets, loggedMeals, removeMealItem, nutritionTotals, coachSnapshot } = useJourney();
  const left = Math.max(0, targets.kcal - nutritionTotals.kcal);
  const suggestion = sarvamAi.generateDietPlan(coachSnapshot);

  return (
    <JourneyShell stepNumber="11">
      <ScreenTopRow left="Today" right="Live macros" />
      <StatHero
        value={nutritionTotals.kcal.toLocaleString('en-IN')}
        unit={`of ${targets.kcal.toLocaleString('en-IN')} kcal`}
        color={JourneyColors.emerald}
      />
      <ProgressBar pct={(nutritionTotals.kcal / Math.max(1, targets.kcal)) * 100} large color={JourneyColors.emerald} />

      <ScreenCard style={{ gap: 10 }}>
        <MacroRow
          label="Protein"
          value={`${nutritionTotals.p} / ${targets.p} g`}
          pct={(nutritionTotals.p / Math.max(1, targets.p)) * 100}
          color={JourneyColors.emerald}
        />
        <MacroRow
          label="Carbs"
          value={`${nutritionTotals.c} / ${targets.c} g`}
          pct={(nutritionTotals.c / Math.max(1, targets.c)) * 100}
          color={JourneyColors.amber}
        />
        <MacroRow
          label="Fat"
          value={`${nutritionTotals.f} / ${targets.f} g`}
          pct={(nutritionTotals.f / Math.max(1, targets.f)) * 100}
          color={JourneyColors.cyan}
        />
      </ScreenCard>

      <ScreenCard style={{ gap: 2 }}>
        <ScreenLabel>Logged meals (tap × to remove)</ScreenLabel>
        {loggedMeals.length === 0 ? (
          <Text style={styles.empty}>No meals logged yet today.</Text>
        ) : (
          loggedMeals.map((m, idx) => (
            <View key={m.id} style={[styles.mealRow, idx > 0 && styles.mealBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealName}>{m.name}</Text>
                <Text style={styles.mealMeta}>
                  {m.category} · P {m.p}g · C {m.c}g · F {m.f}g
                </Text>
              </View>
              <Text style={styles.mealKcal}>{m.kcal}</Text>
              <Pressable onPress={() => removeMealItem(m.id)} style={styles.delBtn}>
                <Text style={styles.delText}>×</Text>
              </Pressable>
            </View>
          ))
        )}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Budget left</Text>
          <Text style={styles.totalVal}>{left.toLocaleString('en-IN')} kcal</Text>
        </View>
      </ScreenCard>

      <ScreenCard style={styles.suggestCard}>
        <ScreenLabel>AI Diet Suggestion (LLM hook)</ScreenLabel>
        <Text style={styles.suggestTitle}>{suggestion}</Text>
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="Check Sleep & Recovery" onPress={() => router.push('/sleep')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  empty: {
    fontSize: 13,
    color: JourneyColors.textSubtle,
    paddingVertical: 10,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
  },
  mealBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: JourneyColors.border,
  },
  mealName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  mealMeta: {
    fontSize: 11,
    color: JourneyColors.textSubtle,
    marginTop: 2,
    fontFamily: JourneyFonts.mono,
  },
  mealKcal: {
    fontSize: 13,
    fontWeight: '700',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.mono,
  },
  delBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: JourneyColors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delText: {
    color: JourneyColors.coral,
    fontSize: 15,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: JourneyColors.borderStrong,
  },
  totalLabel: {
    fontSize: 13,
    color: JourneyColors.textMuted,
    fontWeight: '600',
  },
  totalVal: {
    fontSize: 15,
    color: JourneyColors.emerald,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  suggestCard: {
    gap: 6,
    borderColor: JourneyColors.emeraldBorder,
    backgroundColor: JourneyColors.emeraldSoft,
  },
  suggestTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    color: JourneyColors.text,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
