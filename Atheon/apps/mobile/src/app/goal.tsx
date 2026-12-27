import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { JourneyButton, ScreenSub, ScreenTitle, ScreenTopRow } from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { GOAL_PRESETS, GoalKey } from '@/data/mock-data';

const GOAL_KEYS: GoalKey[] = ['bulking', 'cutting', 'maintenance'];

export default function GoalOnboardingScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { goal, setGoal, onboarding } = useJourney();

  return (
    <JourneyShell stepNumber="03">
      <ScreenTopRow left="Calibration" right="Goal" />
      <ScreenTitle>What&apos;s your primary focus?</ScreenTitle>
      <ScreenSub>
        Pick a baseline preset. Next, choose your preferences and customize your daily targets.
      </ScreenSub>

      <View style={styles.opts}>
        {GOAL_KEYS.map((key) => {
          const item = GOAL_PRESETS[key];
          const isOn = goal === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: isOn }}
              onPress={() => setGoal(key)}
              style={({ pressed }) => [
                styles.opt,
                {
                  backgroundColor: palette.card,
                  borderColor: isOn ? palette.accent : palette.border,
                },
                pressed && styles.pressed,
              ]}>
              <View style={styles.optTop}>
                <View
                  style={[
                    styles.dot,
                    {
                      borderColor: isOn ? palette.textPrimary : palette.borderStrong,
                      backgroundColor: isOn ? palette.textPrimary : 'transparent',
                    },
                  ]}>
                  {isOn ? <View style={[styles.dotInner, { backgroundColor: palette.background }]} /> : null}
                </View>
                <Text style={[styles.optTitle, { color: palette.textPrimary }]}>{item.name}</Text>
                <Text style={[styles.kcalPill, { color: isOn ? palette.textPrimary : palette.textSecondary }]}>
                  {item.kcal.toLocaleString('en-IN')} kcal
                </Text>
              </View>
              <Text style={[styles.optSub, { color: palette.textSecondary }]}>{item.desc}</Text>
              <Text style={[styles.optMeta, { color: palette.textSecondary }]}>
                P {item.p}g · C {item.c}g · F {item.f}g · {item.workoutDays}d/wk
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.spacer} />
      {onboarding.error ? <Text accessibilityRole="alert" style={{ color: palette.textPrimary }}>{onboarding.error}</Text> : null}
      <JourneyButton label="Continue to preferences" onPress={() => {
        if (onboarding.phase === 'setup') onboarding.edit({ step: 'preferences' });
        else router.push('/preferences' as never);
      }} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  opts: {
    gap: 10,
    marginTop: 4,
  },
  opt: {
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderRadius: JourneyRadii.m,
    borderWidth: 1.5,
  },
  optTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  optTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: JourneyFonts.sans,
  },
  kcalPill: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  optSub: {
    fontSize: 12.5,
    paddingLeft: 28,
    fontFamily: JourneyFonts.sans,
  },
  optMeta: {
    fontSize: 11,
    fontWeight: '600',
    paddingLeft: 28,
    fontFamily: JourneyFonts.mono,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  pressed: {
    opacity: 0.78,
  },
});
