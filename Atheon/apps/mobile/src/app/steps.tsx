import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  KeyValueRow,
  ProgressBar,
  ScreenCard,
  ScreenLabel,
  ScreenSub,
  ScreenTopRow,
  StatHero,
  VerticalBars,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { WEEKLY_STEP_HISTORY } from '@/data/mock-data';

export default function StepTrackingScreen() {
  const router = useRouter();
  const { steps, addSteps, targets, healthSummary } = useJourney();
  const pct = Math.min(100, Math.round((steps / Math.max(1, targets.stepGoal)) * 100));
  const distanceKm = (steps * 0.00072).toFixed(1);
  const activeCalories = healthSummary?.activeCalories ?? Math.round(steps * 0.048);
  const sourceLabel =
    healthSummary?.source === 'healthkit'
      ? 'Apple Health'
      : healthSummary?.source === 'health-connect'
        ? 'Health Connect'
        : Platform.OS === 'ios'
          ? 'Live Mock · Editable'
          : 'Live Mock · Editable';

  const maxSteps = Math.max(targets.stepGoal, steps, ...WEEKLY_STEP_HISTORY.map((d) => d.steps));
  const bars = [
    ...WEEKLY_STEP_HISTORY.map((d) => ({
      label: d.day,
      pct: Math.round((d.steps / maxSteps) * 100),
    })),
    { label: 'S', pct: Math.round((steps / maxSteps) * 100), hi: true },
  ];

  return (
    <JourneyShell stepNumber="07">
      <ScreenTopRow left="Today" right={sourceLabel} />
      <StatHero value={steps.toLocaleString('en-IN')} unit="steps" color={JourneyColors.cyan} />
      <ProgressBar pct={pct} large color={JourneyColors.cyan} />
      <ScreenSub>
        {pct}% of your {targets.stepGoal.toLocaleString('en-IN')} step goal
      </ScreenSub>

      <View style={styles.quickRow}>
        <Pressable onPress={() => addSteps(-500)} style={styles.quickBtn}>
          <Text style={styles.quickText}>−500</Text>
        </Pressable>
        <Pressable onPress={() => addSteps(500)} style={[styles.quickBtn, styles.quickBtnHi]}>
          <Text style={[styles.quickText, { color: JourneyColors.cyan }]}>+500</Text>
        </Pressable>
        <Pressable onPress={() => addSteps(1000)} style={[styles.quickBtn, styles.quickBtnHi]}>
          <Text style={[styles.quickText, { color: JourneyColors.cyan }]}>+1,000</Text>
        </Pressable>
      </View>

      <ScreenCard>
        <KeyValueRow label="Distance" value={`${distanceKm} km`} first />
        <KeyValueRow label="Active calories" value={`${activeCalories} kcal`} />
        <KeyValueRow label="Remaining" value={`${Math.max(0, targets.stepGoal - steps).toLocaleString('en-IN')} steps`} />
      </ScreenCard>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>This week</ScreenLabel>
        <VerticalBars bars={bars} height={92} activeColor={JourneyColors.cyan} />
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="View Weekly Analytics" onPress={() => router.push('/analytics')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    alignItems: 'center',
  },
  quickBtnHi: {
    backgroundColor: JourneyColors.cyanSoft,
    borderColor: 'rgba(56,189,248,0.35)',
  },
  quickText: {
    fontSize: 13,
    fontWeight: '700',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
