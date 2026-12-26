import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  MacroRow,
  ScreenCard,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
  StatHero,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyColors } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { GOAL_PRESETS } from '@/data/mock-data';
import { GameButton } from '@/components/pixel-ui';
import { LoadingScreen } from '@/components/loading-screen';
import { useAccount } from '@/context/account-context';

export default function DailyTargetsScreen() {
  const router = useRouter();
  const { goal, targets, updateTarget, saveOnboarding } = useJourney();
  const { snapshot } = useAccount();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (saved && snapshot?.completed) router.replace('/home');
  }, [saved, snapshot?.completed, router]);
  async function submit() {
    if (saving) return;
    setSaving(true); setError('');
    try {
      await saveOnboarding();
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save targets.');
      setSaving(false);
    }
  }
  const macroTotal = Math.max(1, targets.p * 4 + targets.c * 4 + targets.f * 9);
  if (saving) return <LoadingScreen label="Saving your preferences and targets..." />;

  return (
    <JourneyShell stepNumber="04">
      <ScreenTopRow left={GOAL_PRESETS[goal].name} right="Editable" />
      <ScreenTitle>Your daily targets</ScreenTitle>
      <StatHero
        value={targets.kcal.toLocaleString('en-IN')}
        unit="kcal / day"
        color={JourneyColors.emerald}
      />

      <ScreenCard style={styles.cardGap}>
        <MacroRow
          label="Protein"
          value={`${targets.p} g (${Math.round(((targets.p * 4) / macroTotal) * 100)}%)`}
          pct={((targets.p * 4) / macroTotal) * 100}
          color={JourneyColors.emerald}
        />
        <MacroRow
          label="Carbs"
          value={`${targets.c} g (${Math.round(((targets.c * 4) / macroTotal) * 100)}%)`}
          pct={((targets.c * 4) / macroTotal) * 100}
          color={JourneyColors.amber}
        />
        <MacroRow
          label="Fat"
          value={`${targets.f} g (${Math.round(((targets.f * 9) / macroTotal) * 100)}%)`}
          pct={((targets.f * 9) / macroTotal) * 100}
          color={JourneyColors.cyan}
        />
      </ScreenCard>

      <ScreenCard style={styles.stepperCard}>
        <StepperControl
          label="Calories"
          value={`${targets.kcal}`}
          onDec={() => updateTarget('kcal', Math.max(1200, targets.kcal - 50))}
          onInc={() => updateTarget('kcal', Math.min(10000, targets.kcal + 50))}
          accent={JourneyColors.emerald}
        />
        <StepperControl
          label="Protein"
          value={`${targets.p} g`}
          onDec={() => updateTarget('p', Math.max(40, targets.p - 5))}
          onInc={() => updateTarget('p', Math.min(1000, targets.p + 5))}
          accent={JourneyColors.emerald}
        />
        <StepperControl
          label="Carbs"
          value={`${targets.c} g`}
          onDec={() => updateTarget('c', Math.max(20, targets.c - 10))}
          onInc={() => updateTarget('c', Math.min(1500, targets.c + 10))}
          accent={JourneyColors.amber}
        />
        <StepperControl
          label="Fat"
          value={`${targets.f} g`}
          onDec={() => updateTarget('f', Math.max(20, targets.f - 5))}
          onInc={() => updateTarget('f', Math.min(500, targets.f + 5))}
          accent={JourneyColors.cyan}
        />
        <StepperControl
          label="Step goal"
          value={targets.stepGoal.toLocaleString('en-IN')}
          onDec={() => updateTarget('stepGoal', Math.max(2000, targets.stepGoal - 500))}
          onInc={() => updateTarget('stepGoal', Math.min(100000, targets.stepGoal + 500))}
          accent={JourneyColors.cyan}
        />
        <StepperControl
          label="Water goal"
          value={`${targets.waterGoalL} L`}
          onDec={() => updateTarget('waterGoalL', Math.max(1, Math.round((targets.waterGoalL - 0.25) * 100) / 100))}
          onInc={() => updateTarget('waterGoalL', Math.min(6, Math.round((targets.waterGoalL + 0.25) * 100) / 100))}
          accent={JourneyColors.cyan}
        />
      </ScreenCard>

      <ScreenSub>
        These starting targets are estimates. Review them before saving.
      </ScreenSub>

      <View style={styles.spacer} />
      {error ? <>
        <ScreenSub>{error}</ScreenSub>
        <GameButton label="Review onboarding preferences" tone="neutral" onPress={() => router.navigate('/goal')} />
      </> : null}
      <GameButton label="Save and open dashboard" onPress={submit} />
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
