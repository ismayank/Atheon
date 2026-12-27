import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  KeyValueRow,
  ScoreBadge,
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenSub,
  ScreenTopRow,
  StepperControl,
} from '@/components/journey-ui';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';

export default function SleepRecoveryScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { sleepHours, setSleepHours, soreness, setSoreness, readinessScore } = useJourney();

  const deepMin = Math.round(sleepHours * 60 * 0.22);
  const remMin = Math.round(sleepHours * 60 * 0.2);
  const fmtHm = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

  return (
    <JourneyShell stepNumber="12">
      <ScreenTopRow
        left="Recovery"
        right="WHOOP readiness"
        icon={<PixelIcon name="sleep" size={13} color={palette.metrics.sleep} />}
      />

      <ScoreBadge
        score={readinessScore}
        label="Readiness"
        sub={readinessScore >= 70 ? 'Peak to push' : readinessScore >= 45 ? 'Train steady' : 'Recover today'}
        color={palette.metrics.readiness}
      />

      <View
        style={[
          styles.sleepBar,
          { borderColor: palette.borderStrong, backgroundColor: palette.cardSoft },
        ]}>
        <View style={[styles.sleepSeg, { flex: 3, backgroundColor: palette.metrics.sleep }]} />
        <View style={[styles.sleepSeg, { flex: 5, backgroundColor: palette.metrics.water }]} />
        <View style={[styles.sleepSeg, { flex: 2, backgroundColor: palette.metrics.xp }]} />
        <View style={[styles.sleepSeg, { flex: 1, backgroundColor: palette.borderStrong }]} />
      </View>

      <ScreenCard style={{ gap: 6 }}>
        <StepperControl
          label="Sleep duration"
          value={`${sleepHours.toFixed(1)} h`}
          onDec={() => setSleepHours(sleepHours - 0.5)}
          onInc={() => setSleepHours(sleepHours + 0.5)}
          accent={palette.textPrimary}
        />
        <ScreenLabel>Muscle soreness check-in</ScreenLabel>
        <View style={styles.chips}>
          {(['Low', 'Moderate', 'High'] as const).map((lvl) => (
            <ScreenChip
              key={lvl}
              label={lvl}
              active={soreness === lvl}
              onPress={() => setSoreness(lvl)}
            />
          ))}
        </View>
      </ScreenCard>

      <ScreenCard>
        <KeyValueRow label="Deep sleep" value={fmtHm(deepMin)} first />
        <KeyValueRow label="REM sleep" value={fmtHm(remMin)} />
        <KeyValueRow label="Sleep goal" value="8h 00m" />
      </ScreenCard>

      <ScreenSub center>
        {readinessScore >= 70
          ? 'Green zone — recovery looks great. Train as planned.'
          : 'Adjust training intensity based on how you feel today.'}
      </ScreenSub>

      <View style={styles.spacer} />
      <JourneyButton label="Log Hydration" onPress={() => router.push('/hydration')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  sleepBar: {
    flexDirection: 'row',
    gap: 2,
    height: 16,
    padding: 2,
    borderWidth: 2,
    borderRadius: 3,
  },
  sleepSeg: {
    height: '100%',
    borderRadius: 1,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
