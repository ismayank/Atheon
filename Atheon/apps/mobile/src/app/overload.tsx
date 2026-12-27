import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ScreenCard,
  ScreenTitle,
  ScreenTopRow,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';

export default function ProgressiveOverloadScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    exercises,
    nextBenchWeightKg,
    setNextBenchWeightKg,
    overloadAccepted,
    acceptOverload,
  } = useJourney();

  const bench = exercises.find((e) => e.name.toLowerCase().includes('bench'));
  const bestToday = bench?.sets.filter(s => s.done)
    .sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps)[0];
  if (!bestToday) return (
    <JourneyShell stepNumber="06">
      <ScreenTitle>No completed bench sets yet</ScreenTitle>
      <JourneyButton label="Open workout" onPress={() => router.push('/push')} />
    </JourneyShell>
  );

  return (
    <JourneyShell stepNumber="06">
      <ScreenTopRow
        left="Progressive overload"
        right="Bench Press"
        icon={<PixelIcon name="workout" size={13} color={palette.metrics.workout} />}
      />
      <ScreenTitle>
        Best completed set this workout
      </ScreenTitle>

      <View style={styles.cmpRow}>
        <View style={[styles.cmpBox, { backgroundColor: palette.cardSoft, borderColor: palette.metrics.workout }]}>
          <Text style={[styles.cmpLabel, { color: palette.textPrimary }]}>TODAY</Text>
          <Text style={[styles.cmpVal, { color: palette.textPrimary }]}>
            {bestToday.weightKg} kg × {bestToday.reps}
          </Text>
        </View>
      </View>

      <ScreenCard style={styles.cardGap}>
        <Text style={[styles.tipText, { color: palette.textSecondary }]}>
          Adjust your next working weight below if technique and effort feel solid.
        </Text>
        <StepperControl
          label="Next session target"
          value={`${nextBenchWeightKg} kg`}
          onDec={() => setNextBenchWeightKg(nextBenchWeightKg - 2.5)}
          onInc={() => setNextBenchWeightKg(nextBenchWeightKg + 2.5)}
          accent={palette.textPrimary}
        />
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton
        label={
          overloadAccepted
            ? `${nextBenchWeightKg} kg saved · Continue`
            : `Accept ${nextBenchWeightKg} kg for next session`
        }
        done={overloadAccepted}
        onPress={() => {
          acceptOverload();
          router.push('/steps');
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
