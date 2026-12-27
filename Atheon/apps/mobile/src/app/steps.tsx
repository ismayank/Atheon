import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ErrorState,
  KeyValueRow,
  ProgressBar,
  ScreenCard,
  ScreenSub,
  ScreenTopRow,
  StatHero,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { formatMeasure } from '@/services/display-units';

export default function StepTrackingScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { steps, addSteps, targets, healthSummary, distanceMeters, onboarding, wellnessError, reloadWellness } = useJourney();
  const pct = Math.min(100, Math.round((steps / Math.max(1, targets.stepGoal)) * 100));
  const distance = formatMeasure(distanceMeters ?? steps * 0.72, 'distance', onboarding.draft.settings.unitSystem);
  const activeCalories = healthSummary?.activeCalories ?? Math.round(steps * 0.048);
  const sourceLabel =
    healthSummary?.source === 'healthkit'
      ? 'Apple Health'
      : healthSummary?.source === 'health-connect'
        ? 'Health Connect'
        : 'Manual log';

  return (
    <JourneyShell stepNumber="07">
      <ScreenTopRow
        left="Today"
        right={sourceLabel}
        icon={<PixelIcon name="steps" size={13} color={palette.metrics.steps} />}
      />
      <StatHero value={steps.toLocaleString('en-IN')} unit="steps" color={palette.textPrimary} />
      <ProgressBar pct={pct} large color={palette.metrics.steps} />
      {wellnessError ? <ErrorState message={wellnessError} onRetry={reloadWellness} /> : null}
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
        <KeyValueRow label={distanceMeters === null ? 'Estimated distance' : 'Distance'} value={distance} first />
        <KeyValueRow label={healthSummary?.activeCalories == null ? 'Estimated active calories' : 'Active calories'} value={`${activeCalories} kcal`} />
        <KeyValueRow label="Remaining" value={`${Math.max(0, targets.stepGoal - steps).toLocaleString('en-IN')} steps`} />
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
