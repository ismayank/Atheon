import React, { useState } from 'react';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, KeyValueRow, ProgressBar, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle, StatHero } from '@/components/journey-ui';
import { DayNav, LogField, Notice, ReadState, useLogAction, useLogRead, writeJson } from '@/components/health-log-ui';
import { useAccount } from '@/context/account-context';
import { numberField, syncMeasuredSteps, type ActivityDay } from '@/services/health-log';
import { requestHealthAccess } from '@/services/permissions';

export default function Steps() {
  const { request, snapshot } = useAccount();
  const [date, setDate] = useState('');
  const day = useLogRead<ActivityDay>(`/activity/daily${date ? `?date=${date}` : ''}`);
  const [steps, setSteps] = useState('');
  const action = useLogAction();
  const activity = day.data?.activity;
  const goal = snapshot?.targets?.stepGoal;
  function save(native: boolean) {
    void action.run(async () => {
      let saved: { date: string; steps: number };
      if (native) saved = await syncMeasuredSteps(() => requestHealthAccess(false), request);
      else {
        const count = numberField(steps, 'Steps', 0, 2147483647, true);
        if (count === undefined) throw new Error('Enter a measured step total.');
        saved = await request('/activity/sync', writeJson({ steps: count, source: 'manual', date: day.data?.date }));
      }
      setDate(saved.date); setSteps(''); day.refresh();
      return `${saved.steps.toLocaleString()} steps saved for ${saved.date}.`;
    });
  }
  return <JourneyShell stepNumber="07">
    <ScreenTitle>Step tracking</ScreenTitle>
    <ReadState state={day} />
    {day.data && <ScreenCard style={{ gap: 8 }}>
      <ScreenLabel>{day.data.date} · {activity?.source ?? 'Not recorded'}</ScreenLabel>
      <StatHero value={activity?.steps?.toLocaleString() ?? '—'} unit="steps" />
      {!!goal && <><ScreenSub>Daily goal: {goal.toLocaleString()} steps</ScreenSub>
        {activity?.steps != null && <ProgressBar pct={100 * activity.steps / goal} />}</>}
      <KeyValueRow label="Active energy" value={activity?.activeCalories == null ? 'Not recorded' : `${activity.activeCalories} kcal`} />
      <KeyValueRow label="Distance" value={activity?.distanceMeters == null ? 'Not recorded' : `${activity.distanceMeters} m`} />
      <DayNav date={day.data.date} selected={date} set={value => { setDate(value); setSteps(''); }} />
    </ScreenCard>}
    <ScreenCard style={{ gap: 8 }}>
      <ScreenLabel>Device sync</ScreenLabel>
      <ScreenSub>Read today’s measured steps from Apple Health or Health Connect with your permission. This replaces the total for the device’s local day.</ScreenSub>
      <GameButton label="Sync today from device" disabled={action.busy} onPress={() => save(true)} />
    </ScreenCard>
    <ScreenCard style={{ gap: 8 }}>
      <LogField label={`Manual step total · ${day.data?.date ?? 'selected day'}`} value={steps} onChange={setSteps} />
      <ScreenSub>A manual total replaces the day’s activity, including any device energy or distance measurements.</ScreenSub>
      <GameButton label="Save manual total" disabled={!day.data || action.busy} tone="neutral" onPress={() => save(false)} />
    </ScreenCard>
    <Notice text={action.status} />
  </JourneyShell>;
}
