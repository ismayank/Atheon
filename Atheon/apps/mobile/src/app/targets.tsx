import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  MacroRow,
  ScreenCard,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
  StatHero,
  StepperControl,
} from '@/components/journey-ui';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { GOAL_PRESETS } from '@/data/mock-data';
import { formatMeasure } from '@/services/display-units';

export default function DailyTargetsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { goal, targets, updateTarget, onboarding } = useJourney();
  const macroTotal = Math.max(1, targets.p * 4 + targets.c * 4 + targets.f * 9);

  return (
    <JourneyShell stepNumber="04">
      <ScreenTopRow left={GOAL_PRESETS[goal].name} right="Editable" />
      <ScreenTitle>Your daily targets</ScreenTitle>
      <StatHero
        value={targets.kcal.toLocaleString('en-IN')}
        unit="kcal / day"
        color={palette.textPrimary}
      />

      <ScreenCard style={styles.cardGap}>
        <MacroRow
          label="Protein"
          value={`${targets.p} g (${Math.round(((targets.p * 4) / macroTotal) * 100)}%)`}
          pct={((targets.p * 4) / macroTotal) * 100}
          color={palette.accent}
        />
        <MacroRow
          label="Carbs"
          value={`${targets.c} g (${Math.round(((targets.c * 4) / macroTotal) * 100)}%)`}
          pct={((targets.c * 4) / macroTotal) * 100}
          color={palette.accent}
        />
        <MacroRow
          label="Fat"
          value={`${targets.f} g (${Math.round(((targets.f * 9) / macroTotal) * 100)}%)`}
          pct={((targets.f * 9) / macroTotal) * 100}
          color={palette.accent}
        />
      </ScreenCard>

      <ScreenCard style={styles.stepperCard}>
        <StepperControl
          label="Calories"
          value={`${targets.kcal}`}
          onDec={() => updateTarget('kcal', Math.max(1200, targets.kcal - 50))}
          onInc={() => updateTarget('kcal', Math.min(10000, targets.kcal + 50))}
          accent={palette.textPrimary}
        />
        <StepperControl
          label="Protein"
          value={`${targets.p} g`}
          onDec={() => updateTarget('p', Math.max(40, targets.p - 5))}
          onInc={() => updateTarget('p', Math.min(1000, targets.p + 5))}
          accent={palette.textPrimary}
        />
        <StepperControl
          label="Carbs"
          value={`${targets.c} g`}
          onDec={() => updateTarget('c', Math.max(20, targets.c - 10))}
          onInc={() => updateTarget('c', Math.min(1500, targets.c + 10))}
          accent={palette.textPrimary}
        />
        <StepperControl
          label="Fat"
          value={`${targets.f} g`}
          onDec={() => updateTarget('f', Math.max(20, targets.f - 5))}
          onInc={() => updateTarget('f', Math.min(500, targets.f + 5))}
          accent={palette.textPrimary}
        />
        <StepperControl
          label="Step goal"
          value={targets.stepGoal.toLocaleString('en-IN')}
          onDec={() => updateTarget('stepGoal', Math.max(2000, targets.stepGoal - 500))}
          onInc={() => updateTarget('stepGoal', Math.min(100000, targets.stepGoal + 500))}
          accent={palette.textPrimary}
        />
        <StepperControl
          label="Water goal"
          value={formatMeasure(targets.waterGoalL * 1000, 'water', onboarding.draft.settings.unitSystem)}
          onDec={() => updateTarget('waterGoalL', Math.max(1, Math.round((targets.waterGoalL - 0.25) * 100) / 100))}
          onInc={() => updateTarget('waterGoalL', Math.min(6, Math.round((targets.waterGoalL + 0.25) * 100) / 100))}
          accent={palette.textPrimary}
        />
      </ScreenCard>

      <ScreenSub>
        Every screen in the app reads these targets live. Adjust them anytime.
      </ScreenSub>

      <View style={styles.spacer} />
      {onboarding.error ? <Text accessibilityRole="alert" style={{ color: palette.textPrimary }}>{onboarding.error}</Text> : null}
      <JourneyButton label={onboarding.saving ? 'Saving...' : onboarding.phase === 'setup' ? 'Finish setup' : 'Save targets'}
        onPress={async () => { if (await onboarding.finish()) router.replace('/home'); }} />
      <JourneyButton label="Back to preferences" variant="ghost" onPress={() => {
        if (onboarding.phase === 'setup') onboarding.edit({ step: 'preferences' });
        else router.navigate('/preferences' as never);
      }} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  cardGap: {
    gap: 10,
  },
  stepperCard: {
    gap: 2,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
