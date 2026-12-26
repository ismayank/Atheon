import React, { useState } from 'react';
import { router } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { GameButton, KeyValueRow, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle } from '@/components/journey-ui';
import { LogField, Notice, Pager, ReadState, useLogAction, useLogPage, writeJson } from '@/components/health-log-ui';
import { useAccount } from '@/context/account-context';
import { bodyEntry, bodyFields, recoveryEntry, type BodyMetric, type Form, type Recovery } from '@/services/health-log';

function BodyJournal() {
  const { request } = useAccount();
  const [form, setForm] = useState<Form>({});
  const history = useLogPage<BodyMetric>('/body-metrics/history');
  const action = useLogAction();
  function save() {
    void action.run(async () => {
      await request('/body-metrics', writeJson(bodyEntry(form)));
      setForm({}); history.reset(); return 'Measurements logged.';
    });
  }
  return <>
    <ScreenTitle>Body measurements</ScreenTitle>
    <ScreenSub>Record only what you measured. Blank values are not stored as zero.</ScreenSub>
    <ScreenCard style={{ gap: 8 }}>
      {Object.entries(bodyFields).map(([key, label]) => <LogField key={key} label={label} value={form[key]}
        onChange={v => setForm({ ...form, [key]: v })} />)}
      <LogField label="Notes (optional)" value={form.notes} onChange={notes => setForm({ ...form, notes })} text maxLength={2000} />
      <GameButton label="Save measurements" disabled={action.busy} onPress={save} />
      <Notice text={action.status} />
    </ScreenCard>
    <ScreenLabel>Measurement history</ScreenLabel>
    <ReadState state={history} />
    {history.rows?.length === 0 && <ScreenSub>No measurements yet.</ScreenSub>}
    {history.rows?.map(row => <ScreenCard key={row.id} style={{ gap: 6 }}>
      <ScreenLabel>{new Date(row.recordedAt).toLocaleString()}</ScreenLabel>
      {(Object.keys(bodyFields) as (keyof typeof bodyFields)[]).map(key => row[key] != null &&
        <KeyValueRow key={key} label={bodyFields[key]} value={String(row[key])} />)}
      {!!row.notes && <ScreenSub>{row.notes}</ScreenSub>}
    </ScreenCard>)}
    <Pager state={history} />
  </>;
}

export default function Sleep() {
  const { request } = useAccount();
  const [body, showBody] = useState(false);
  const [date, setDate] = useState('');
  const [minutes, setMinutes] = useState('');
  const [soreness, setSoreness] = useState('');
  const action = useLogAction();
  const history = useLogPage<Recovery>('/recovery/history');
  function save() {
    void action.run(async () => {
      const row = await request<Recovery>('/recovery/check-in', writeJson(recoveryEntry(minutes, soreness, date)));
      setMinutes(''); setSoreness(''); setDate(''); history.reset(); return `Check-in saved for ${row.date}.`;
    });
  }
  return <JourneyShell stepNumber="12">
    {body ? <>
      <GameButton label="Back to sleep & recovery" tone="neutral" onPress={() => showBody(false)} />
      <BodyJournal />
    </> : <>
      <ScreenTitle>Sleep & recovery</ScreenTitle>
      <ScreenCard style={{ gap: 8 }}>
        <ScreenLabel>Daily check-in</ScreenLabel>
        <ScreenSub>This replaces the check-in for that date. Log at least one measurement; an empty field means not recorded.</ScreenSub>
        <LogField text label="Date (optional)" placeholder="YYYY-MM-DD · defaults to today" value={date} onChange={setDate} maxLength={10} />
        <LogField label="Sleep duration (minutes)" value={minutes} onChange={setMinutes} />
        <LogField label="Muscle soreness (0–10)" value={soreness} onChange={setSoreness} />
        <GameButton label="Save recovery check-in" disabled={action.busy} onPress={save} />
        <Notice text={action.status} />
      </ScreenCard>
      <GameButton label="Open body measurements" tone="neutral" onPress={() => showBody(true)} />
      <ScreenLabel>Recovery history</ScreenLabel>
      <ReadState state={history} />
      {history.rows?.length === 0 && <ScreenSub>No check-ins yet.</ScreenSub>}
      {history.rows?.map(row => <ScreenCard key={row.date}>
        <ScreenLabel>{row.date} · {row.source}</ScreenLabel>
        <KeyValueRow label="Sleep" value={row.sleepMinutes == null ? 'Not recorded' : `${Math.floor(row.sleepMinutes / 60)} h ${row.sleepMinutes % 60} min`} />
        <KeyValueRow label="Soreness" value={row.soreness == null ? 'Not recorded' : `${row.soreness} / 10`} />
      </ScreenCard>)}
      <Pager state={history} />
      <GameButton label="Log hydration" tone="neutral" onPress={() => router.push('/hydration')} />
    </>}
  </JourneyShell>;
}
