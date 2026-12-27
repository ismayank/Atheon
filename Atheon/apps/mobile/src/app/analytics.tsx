import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  KeyValueRow,
  MacroRow,
  ScreenCard,
  ScreenLabel,
  ScreenSub,
  ScreenTopRow,
  StatHero,
  VerticalBars,
} from '@/components/journey-ui';
import { JourneyColors } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { WEEKLY_VOLUME_HISTORY } from '@/data/mock-data';

export default function WeeklyAnalyticsScreen() {
  const router = useRouter();
  const { todayVolumeKg, totalWeeklyVolumeKg, sessionsCount, muscleSplit, overloadAccepted } =
    useJourney();

  const maxVol = Math.max(todayVolumeKg, ...WEEKLY_VOLUME_HISTORY.map((d) => d.kg), 1);
  const bars = [
    ...WEEKLY_VOLUME_HISTORY.map((d) => ({
      label: d.day,
      pct: Math.round((d.kg / maxVol) * 100),
    })),
    { label: 'S', pct: Math.round((todayVolumeKg / maxVol) * 100), hi: true },
  ];

  return (
    <JourneyShell stepNumber="08">
      <ScreenTopRow left="This week" right="Live strain" />
      <StatHero
        value={totalWeeklyVolumeKg.toLocaleString('en-IN')}
        unit="kg lifted"
        color={JourneyColors.coral}
      />
      <ScreenSub>
        Today&apos;s Push Day contributed {todayVolumeKg.toLocaleString('en-IN')} kg live.
      </ScreenSub>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Volume by day</ScreenLabel>
        <VerticalBars bars={bars} height={96} activeColor={JourneyColors.coral} />
      </ScreenCard>

      <ScreenCard>
        <KeyValueRow label="Sessions" value={String(sessionsCount)} first />
        <KeyValueRow label="Personal records" value={overloadAccepted ? '4' : '3'} accent={JourneyColors.emerald} />
        <KeyValueRow label="Today volume" value={`${todayVolumeKg.toLocaleString('en-IN')} kg`} />
      </ScreenCard>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Muscle distribution</ScreenLabel>
        {muscleSplit.map((m) => (
          <MacroRow
            key={m.label}
            label={m.label}
            value={`${m.pct}%`}
            pct={m.pct}
            color={m.label === 'Chest' ? JourneyColors.coral : JourneyColors.emerald}
          />
        ))}
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="Log Meal by Voice" onPress={() => router.push('/voicelog')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
