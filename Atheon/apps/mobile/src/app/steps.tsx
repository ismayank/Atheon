import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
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
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { WEEKLY_STEP_HISTORY } from '@/data/mock-data';

export default function StepTrackingScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { steps, addSteps, targets, healthSummary } = useJourney();
  const pct = Math.min(100, Math.round((steps / Math.max(1, targets.stepGoal)) * 100));
  const distanceKm = (steps * 0.00072).toFixed(1);
  const activeCalories = healthSummary?.activeCalories ?? Math.round(steps * 0.048);
  const sourceLabel =
    healthSummary?.source === 'healthkit'
      ? 'Apple Health'
      : healthSummary?.source === 'health-connect'
        ? 'Health Connect'
        : 'SAMPLE DATA · EDITABLE';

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
      <ScreenTopRow
        left="Today"
        right={sourceLabel}
        icon={<PixelIcon name="steps" size={13} color={palette.metrics.steps} />}
      />
      <StatHero value={steps.toLocaleString('en-IN')} unit="steps" color={palette.textPrimary} />
      <ProgressBar pct={pct} large color={palette.metrics.steps} />
      <ScreenSub>
        {pct}% of your {targets.stepGoal.toLocaleString('en-IN')} step goal
      </ScreenSub>

      <View style={styles.quickRow}>
        <Pressable
          onPress={() => addSteps(-500)}
          style={[styles.quickBtn, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.quickText, { color: palette.textSecondary }]}>−500</Text>
        </Pressable>
        <Pressable
          onPress={() => addSteps(500)}
          style={[styles.quickBtn, { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]}>
          <Text style={[styles.quickText, { color: palette.textPrimary }]}>+500</Text>
        </Pressable>
        <Pressable
          onPress={() => addSteps(1000)}
          style={[styles.quickBtn, { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]}>
          <Text style={[styles.quickText, { color: palette.textPrimary }]}>+1,000</Text>
        </Pressable>
      </View>

      <ScreenCard>
        <KeyValueRow label="Distance" value={`${distanceKm} km`} first />
        <KeyValueRow label="Active calories" value={`${activeCalories} kcal`} />
        <KeyValueRow label="Remaining" value={`${Math.max(0, targets.stepGoal - steps).toLocaleString('en-IN')} steps`} />
      </ScreenCard>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>This week</ScreenLabel>
        <VerticalBars bars={bars} height={92} activeColor={palette.metrics.steps} />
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
    borderWidth: 1,
    alignItems: 'center',
  },
  quickText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
