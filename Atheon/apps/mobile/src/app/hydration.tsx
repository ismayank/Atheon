import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ErrorState,
  ProgressBar,
  ScreenCard,
  ScreenSub,
  ScreenTopRow,
  StatHero,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { formatMeasure } from '@/services/display-units';

export default function HydrationScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { waterL, addWaterMl, resetWater, targets, onboarding, wellnessError, reloadWellness } = useJourney();
  const water = (ml: number) => formatMeasure(ml, 'water', onboarding.draft.settings.unitSystem);
  const [pendingGoal, setPendingGoal] = React.useState<number | null>(null);
  const goal = pendingGoal ?? targets.waterGoalL;
  const pct = Math.min(100, Math.round((waterL / Math.max(0.5, targets.waterGoalL)) * 100));
  const filledCount = Math.min(10, Math.round((waterL / Math.max(0.5, targets.waterGoalL)) * 10));

  return (
    <JourneyShell stepNumber="13">
      <ScreenTopRow
        left="Hydration"
        right={`${pct}% OF GOAL`}
        icon={
          <PixelIcon
            name="water"
            size={14}
            fill={pct / 100}
            color={palette.metrics.water}
          />
        }
      />
      <StatHero
        value={water(waterL * 1000)}
        unit={`of ${water(targets.waterGoalL * 1000)}`}
        color={palette.textPrimary}
      />
      <ProgressBar pct={pct} large color={palette.metrics.water} />
      {wellnessError ? <ErrorState message={wellnessError} onRetry={reloadWellness} /> : null}

      <ScreenCard style={{ gap: 12 }}>
        <View style={styles.glasses}>
          {Array.from({ length: 10 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.glass,
                { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
                i < filledCount && {
                  backgroundColor: palette.metrics.water,
                  borderColor: palette.metrics.water,
                },
              ]}
            />
          ))}
        </View>
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => addWaterMl(-250)}
            style={[styles.quickBtn, { backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
            <Text style={[styles.quickText, { color: palette.textSecondary }]}>−{water(250)}</Text>
          </Pressable>
          <Pressable
            onPress={() => addWaterMl(250)}
            style={[styles.quickBtn, { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]}>
            <Text style={[styles.quickText, { color: palette.textPrimary }]}>+{water(250)}</Text>
          </Pressable>
          <Pressable
            onPress={() => addWaterMl(500)}
            style={[styles.quickBtn, { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]}>
            <Text style={[styles.quickText, { color: palette.textPrimary }]}>+{water(500)}</Text>
          </Pressable>
        </View>
        <Pressable onPress={resetWater} style={styles.resetBtn}>
          <Text style={[styles.resetText, { color: palette.textSecondary }]}>Reset today</Text>
        </Pressable>
      </ScreenCard>

      <ScreenCard>
        <StepperControl
          label="Daily water goal"
          value={water(goal * 1000)}
          onDec={() => { if (!onboarding.saving) setPendingGoal(Math.max(1, goal - 0.25)); }}
          onInc={() => { if (!onboarding.saving) setPendingGoal(Math.min(6, goal + 0.25)); }}
          accent={palette.textPrimary}
        />
        {pendingGoal !== null && <JourneyButton label={onboarding.saving ? 'Saving…' : 'Save water goal'} onPress={async () => {
          if (onboarding.get().saving) return;
          if (await onboarding.saveWaterGoal(pendingGoal)) setPendingGoal(null);
        }} />}
        {onboarding.error ? <ErrorState message={onboarding.error} /> : null}
      </ScreenCard>

      <ScreenSub center>Hydration contributes live to your Recovery Readiness score.</ScreenSub>

      <View style={styles.spacer} />
      <JourneyButton label="Open AI Coach" onPress={() => router.push('/coach')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  glasses: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  glass: {
    width: '17%',
    height: 36,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderWidth: 1.5,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  quickText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  resetBtn: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  resetText: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
