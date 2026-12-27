import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ProgressBar,
  ScreenCard,
  ScreenSub,
  ScreenTopRow,
  StatHero,
  StepperControl,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';

export default function HydrationScreen() {
  const router = useRouter();
  const { waterL, addWaterMl, resetWater, targets, updateTarget } = useJourney();
  const pct = Math.min(100, Math.round((waterL / Math.max(0.5, targets.waterGoalL)) * 100));
  const filledCount = Math.min(10, Math.round((waterL / Math.max(0.5, targets.waterGoalL)) * 10));

  return (
    <JourneyShell stepNumber="13">
      <ScreenTopRow left="Hydration" right={`${pct}% OF GOAL`} />
      <StatHero
        value={waterL.toFixed(2).replace(/\.00$/, '.0')}
        unit={`of ${targets.waterGoalL.toFixed(1)} L`}
        color={JourneyColors.cyan}
      />
      <ProgressBar pct={pct} large color={JourneyColors.cyan} />

      <ScreenCard style={{ gap: 12 }}>
        <View style={styles.glasses}>
          {Array.from({ length: 10 }).map((_, i) => (
            <View
              key={i}
              style={[styles.glass, i < filledCount && styles.glassOn]}
            />
          ))}
        </View>
        <View style={styles.quickRow}>
          <Pressable onPress={() => addWaterMl(-250)} style={styles.quickBtn}>
            <Text style={styles.quickText}>−250</Text>
          </Pressable>
          <Pressable onPress={() => addWaterMl(250)} style={[styles.quickBtn, styles.quickHi]}>
            <Text style={[styles.quickText, { color: JourneyColors.cyan }]}>+250 ml</Text>
          </Pressable>
          <Pressable onPress={() => addWaterMl(500)} style={[styles.quickBtn, styles.quickHi]}>
            <Text style={[styles.quickText, { color: JourneyColors.cyan }]}>+500 ml</Text>
          </Pressable>
        </View>
        <Pressable onPress={resetWater} style={styles.resetBtn}>
          <Text style={styles.resetText}>Reset today</Text>
        </Pressable>
      </ScreenCard>

      <ScreenCard>
        <StepperControl
          label="Daily water goal"
          value={`${targets.waterGoalL.toFixed(1)} L`}
          onDec={() => updateTarget('waterGoalL', Math.max(1, Math.round((targets.waterGoalL - 0.25) * 100) / 100))}
          onInc={() => updateTarget('waterGoalL', Math.min(6, Math.round((targets.waterGoalL + 0.25) * 100) / 100))}
          accent={JourneyColors.cyan}
        />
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
    borderColor: JourneyColors.borderStrong,
    backgroundColor: JourneyColors.cardSoft,
  },
  glassOn: {
    backgroundColor: JourneyColors.cyan,
    borderColor: JourneyColors.cyan,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    alignItems: 'center',
  },
  quickHi: {
    backgroundColor: JourneyColors.cyanSoft,
    borderColor: 'rgba(56,189,248,0.35)',
  },
  quickText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  resetBtn: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  resetText: {
    fontSize: 12,
    color: JourneyColors.textSubtle,
    textDecorationLine: 'underline',
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
