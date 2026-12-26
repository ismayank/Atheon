import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenTitle,
  ScreenTopRow,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { PREVIOUS_BENCH_BEST } from '@/data/mock-data';

export default function ProgressiveOverloadScreen() {
  const router = useRouter();
  const {
    exercises,
    nextBenchWeightKg,
    setNextBenchWeightKg,
    overloadAccepted,
    acceptOverload,
  } = useJourney();

  const bench = exercises.find((e) => e.name.toLowerCase().includes('bench'));
  const bestToday = bench?.sets.reduce(
    (best, s) => (s.reps > best.reps && s.weightKg >= PREVIOUS_BENCH_BEST.weightKg ? s : best),
    bench.sets[0] ?? { weightKg: 50, reps: 12 },
  ) ?? { weightKg: 50, reps: 12 };

  const repDelta = bestToday.reps - PREVIOUS_BENCH_BEST.reps;

  return (
    <JourneyShell stepNumber="06">
      <ScreenTopRow left="Progressive overload" right="Bench Press" />
      <ScreenTitle>
        {repDelta > 0 ? `+${repDelta} reps at ${bestToday.weightKg} kg` : 'Steady progression'}
      </ScreenTitle>

      <View style={styles.cmpRow}>
        <View style={styles.cmpBox}>
          <Text style={styles.cmpLabel}>LAST SESSION</Text>
          <Text style={styles.cmpVal}>
            {PREVIOUS_BENCH_BEST.weightKg} kg × {PREVIOUS_BENCH_BEST.reps}
          </Text>
        </View>
        <View style={[styles.cmpBox, styles.cmpBoxOn]}>
          <Text style={[styles.cmpLabel, { color: JourneyColors.emerald }]}>TODAY</Text>
          <Text style={styles.cmpVal}>
            {bestToday.weightKg} kg × {bestToday.reps}
          </Text>
        </View>
      </View>

      <View style={styles.trendWrap}>
        <ScreenLabel>Last 3 sessions</ScreenLabel>
        <View style={styles.trendRow}>
          {PREVIOUS_BENCH_BEST.history.map((h) => (
            <View key={h.label} style={styles.trendItem}>
              <Text style={styles.trendText}>{h.label}</Text>
            </View>
          ))}
          <View style={[styles.trendItem, styles.trendOn]}>
            <Text style={[styles.trendText, styles.trendOnText]}>
              {bestToday.weightKg} × {bestToday.reps}
            </Text>
          </View>
        </View>
      </View>

      <ScreenCard style={styles.cardGap}>
        <Text style={styles.tipText}>
          Adjust your next working weight below if technique and effort feel solid.
        </Text>
        <StepperControl
          label="Next session target"
          value={`${nextBenchWeightKg} kg`}
          onDec={() => setNextBenchWeightKg(nextBenchWeightKg - 2.5)}
          onInc={() => setNextBenchWeightKg(nextBenchWeightKg + 2.5)}
          accent={JourneyColors.amber}
        />
      </ScreenCard>

      <View style={styles.chips}>
        <ScreenChip label="get_workout_history" active color={JourneyColors.amber} />
      </View>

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
    backgroundColor: JourneyColors.card,
    borderWidth: 1.5,
    borderColor: JourneyColors.border,
  },
  cmpBoxOn: {
    borderColor: JourneyColors.emerald,
    backgroundColor: JourneyColors.emeraldSoft,
  },
  cmpLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: JourneyColors.textSubtle,
    fontFamily: JourneyFonts.mono,
  },
  cmpVal: {
    fontSize: 18,
    fontWeight: '700',
    color: JourneyColors.text,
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
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    alignItems: 'center',
  },
  trendOn: {
    backgroundColor: JourneyColors.emerald,
    borderColor: JourneyColors.emerald,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  trendOnText: {
    color: '#0E1230',
    fontWeight: '700',
  },
  cardGap: {
    gap: 8,
  },
  tipText: {
    fontSize: 13,
    lineHeight: 18,
    color: JourneyColors.textMuted,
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
