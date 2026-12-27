import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { adjustWeight, formatMeasure } from '@/services/display-units';

export default function ProgressiveOverloadScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    exercises,
    workoutDone, workoutReady, workoutError, workoutBusy, reloadWorkout, acceptOverload, onboarding,
  } = useJourney();
  const [selection, select] = React.useState<string>();
  const [choice, setChoice] = React.useState<{ id: string; weight: number }>();
  const eligible = exercises.filter(ex => ex.sets.some(s => s.done && s.weighted));
  const entry = eligible.find(e => e.id === selection) ?? eligible[0];
  const bestToday = entry?.sets.filter(s => s.done && s.weighted)
    .sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps)[0];
  if (!workoutReady || workoutError) return <JourneyShell stepNumber="06">
    <ScreenTitle>Working weights</ScreenTitle><ScreenSub>{workoutError || 'Loading your records…'}</ScreenSub>
    {workoutError ? <JourneyButton label="Reload workout" onPress={reloadWorkout} /> : null}
  </JourneyShell>;
  if (!workoutDone || !entry || !bestToday) return (
    <JourneyShell stepNumber="06">
      <ScreenTitle>Finish a workout with a weighted set first</ScreenTitle>
      <JourneyButton label="Open workout" onPress={() => router.push('/push')} />
    </JourneyShell>
  );
  const weight = choice?.id === entry.id ? choice.weight : entry.nextWeightKg ?? bestToday.weightKg;
  const accepted = weight === entry.nextWeightKg;
  const formatted = (w: number) => formatMeasure(w, 'weight', onboarding.draft.settings.unitSystem);
  return (
    <JourneyShell stepNumber="06">
      <ScreenTopRow
        left="Progressive overload"
        right={entry.name}
        icon={<PixelIcon name="workout" size={13} color={palette.metrics.workout} />}
      />
      <ScreenTitle>
        Best completed set this workout
      </ScreenTitle>
      <View style={styles.chips}>{eligible.map(e =>
        <ScreenChip key={e.id} label={e.name} active={e.id === entry.id} onPress={() => select(e.id)} />
      )}</View>

      <View style={styles.cmpRow}>
        <View style={[styles.cmpBox, { backgroundColor: palette.cardSoft, borderColor: palette.metrics.workout }]}>
          <Text style={[styles.cmpLabel, { color: palette.textPrimary }]}>COMPLETED SET</Text>
          <Text style={[styles.cmpVal, { color: palette.textPrimary }]}>
            {formatted(bestToday.weightKg)} × {bestToday.reps}
          </Text>
        </View>
      </View>

      <ScreenCard style={styles.cardGap}>
        <Text style={[styles.tipText, { color: palette.textSecondary }]}>
          Adjust your next working weight below if technique and effort feel solid.
        </Text>
        <StepperControl
          label="Next session target"
          value={formatted(weight)}
          onDec={() => setChoice({ id: entry.id, weight: adjustWeight(weight, -2.5, onboarding.draft.settings.unitSystem) })}
          onInc={() => setChoice({ id: entry.id, weight: adjustWeight(weight, 2.5, onboarding.draft.settings.unitSystem) })}
          accent={palette.textPrimary}
        />
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton
        label={
          workoutBusy ? 'Saving…' : accepted
            ? `${formatted(weight)} saved · Continue`
            : `Accept ${formatted(weight)} for next session`
        }
        done={accepted}
        onPress={async () => {
          if (accepted || await acceptOverload(entry.id, weight)) router.push('/steps');
        }}
      />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  cmpRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cmpBox: {
    flex: 1,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: JourneyRadii.m,
    borderWidth: 1.5,
  },
  cmpLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    fontFamily: JourneyFonts.mono,
  },
  cmpVal: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: JourneyFonts.sans,
  },
  trendWrap: {
    gap: 8,
  },
  trendRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trendItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
    alignItems: 'center',
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: JourneyFonts.mono,
  },
  cardGap: {
    gap: 8,
  },
  tipText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: JourneyFonts.sans,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
});
