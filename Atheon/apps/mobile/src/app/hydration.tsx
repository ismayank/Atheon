import React, { useState } from 'react';
import { View } from 'react-native';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, ProgressBar, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle, StatHero } from '@/components/journey-ui';
import { LogField, Notice, Pager, ReadState, useLogAction, useLogPage, useLogRead, writeJson } from '@/components/health-log-ui';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { numberField, type Hydration, type WaterDaily } from '@/services/health-log';

export default function HydrationScreen() {
  const { request, snapshot } = useAccount();
  const { palette } = useTheme();
  const day = useLogRead<WaterDaily>('/hydration/daily');
  const history = useLogPage<Hydration>('/hydration/history');
  const action = useLogAction();
  const [amount, setAmount] = useState('');
  const goal = snapshot?.targets?.waterGoalL;
  function drink(input: string) {
    void action.run(async () => {
      const amountMl = numberField(input, 'Water (ml)', 1, 10000, true);
      if (!amountMl) throw new Error('Enter the amount of water.');
      const entry = await request<Hydration>('/hydration', writeJson({ amountMl }));
      day.refresh(); history.reset(); setAmount('');
      return `Logged ${entry.amountMl} ml.`;
    });
  }
  return <JourneyShell stepNumber="13">
    <ScreenTitle>Hydration</ScreenTitle>
    <ReadState state={day} />
    {day.data && <ScreenCard style={{ gap: 8 }}>
      <ScreenLabel>{day.data.date}</ScreenLabel>
      <StatHero value={day.data.totalMl == null ? '—' : String(day.data.totalMl)} unit="ml logged" />
      {day.data.count === 0 && <ScreenSub>No water logged today.</ScreenSub>}
      {!!goal && <><ProgressBar color={palette.hydration} pct={100 * (day.data.totalMl ?? 0) / (goal * 1000)} /><ScreenSub>Daily goal: {goal} L</ScreenSub></>}
    </ScreenCard>}
    <ScreenCard style={{ gap: 8 }}>
      <ScreenLabel>Quick log</ScreenLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <GameButton label="Log 250 ml" style={{ width: 'auto' }} onPress={() => drink('250')} disabled={action.busy} />
        <GameButton label="Log 500 ml" style={{ width: 'auto' }} tone="neutral" onPress={() => drink('500')} disabled={action.busy} />
      </View>
      <LogField label="Custom amount (ml)" value={amount} onChange={setAmount} />
      <GameButton label="Log custom amount" tone="neutral" onPress={() => drink(amount)} disabled={action.busy} />
      <Notice text={action.status} />
    </ScreenCard>
    <ScreenLabel>Water history</ScreenLabel>
    <ReadState state={history} />
    {history.rows?.length === 0 && <ScreenSub>No entries yet.</ScreenSub>}
    {history.rows?.map(row => <ScreenCard key={row.id}><ScreenLabel>{row.amountMl} ml</ScreenLabel>
      <ScreenSub>{new Date(row.recordedAt).toLocaleString()} · {row.source}</ScreenSub></ScreenCard>)}
    <Pager state={history} />
  </JourneyShell>;
}
