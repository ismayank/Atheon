import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorState, GameButton, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, ScreenTopRow } from '@/components/journey-ui';
import { useAccount } from '@/context/account-context';
import { jsonBody, setPayload, summarizeSet, type LoggedSet, type MetricDraft, type SessionEntry, type Workout } from '@/services/training';
import { Catalog } from './catalog';
import { Field, styles, useTrainingAction } from './controls';

const blank: MetricDraft = { reps: '', weightKg: '', durationSeconds: '', distanceMeters: '', notes: '' };
const metrics = [['reps', 'Reps'], ['weightKg', 'Weight (kg)'], ['durationSeconds', 'Duration (seconds)'], ['distanceMeters', 'Distance (m)']] as const;
function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
function SessionClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(Date.now);
  const [rest, setRest] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(90);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const seconds = rest === null ? remaining : Math.max(0, Math.ceil((rest - now) / 1000));
  return <ScreenCard style={styles.section}>
    <ScreenTopRow left={`Live · ${clock(Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000)))}`} right={`Rest · ${clock(seconds)}`} />
    <View style={styles.row}>
      <ScreenChip label={rest !== null && seconds > 0 ? 'Pause rest' : 'Start rest'} onPress={() => {
        if (rest !== null && seconds > 0) { setRest(null); setRemaining(seconds); }
        else setRest(Date.now() + (seconds || 90) * 1000);
      }} />
      <ScreenChip label="+30s" onPress={() => { if (rest !== null) setRest(Math.max(Date.now(), rest) + 30000); else setRemaining(remaining + 30); }} />
      <ScreenChip label="Reset rest" onPress={() => { setRest(null); setRemaining(90); }} />
    </View>
  </ScreenCard>;
}

function EntryCard({ entry, busy, logSet, saveNotes, remove }: {
  entry: SessionEntry; busy: boolean; logSet: (draft: MetricDraft) => void;
  saveNotes: (notes: string) => void; remove: () => void;
}) {
  const [edit, setEdit] = useState<'set' | 'notes' | 'remove' | null>(null);
  const [draft, setDraft] = useState(blank);
  const [notes, setNotes] = useState(entry.notes ?? '');
  return <ScreenCard style={styles.section}>
    <ScreenLabel>{entry.exerciseName}</ScreenLabel>
    {entry.notes && <ScreenSub>{entry.notes}</ScreenSub>}
    {entry.sets.length === 0 ? <ScreenSub>No sets logged yet.</ScreenSub> :
      entry.sets.map(s => <ScreenSub key={s.id}>Set {s.setNumber} · {summarizeSet(s)}</ScreenSub>)}
    <View style={styles.row}>
      <GameButton style={{ width: 'auto' }} label={edit === 'set' ? 'Close set entry' : 'Add set'} accessibilityLabel={edit === 'set' ? 'Close set entry' : `Add set for ${entry.exerciseName}`}
        tone={edit === 'set' ? 'neutral' : 'grass'} disabled={busy} onPress={() => setEdit(edit === 'set' ? null : 'set')} />
      <ScreenChip label="Exercise notes" onPress={() => { setNotes(entry.notes ?? ''); setEdit('notes'); }} />
      <ScreenChip label="Remove exercise" onPress={() => setEdit('remove')} />
    </View>
    {edit === 'set' && <>
      <ScreenSub>Enter reps, time or distance. Weight and notes are optional.</ScreenSub>
      {metrics.map(([key, label]) => <Field key={key} label={label} keyboardType={key === 'reps' || key === 'durationSeconds' ? 'number-pad' : 'decimal-pad'}
        value={draft[key]} onChangeText={v => setDraft({ ...draft, [key]: v })} />)}
      <Field label="Set notes" value={draft.notes} onChangeText={v => setDraft({ ...draft, notes: v })} maxLength={2000} />
      <GameButton label="Log completed set" disabled={busy} onPress={() => logSet(draft)} />
    </>}
    {edit === 'notes' && <>
      <Field label="Exercise notes" value={notes} onChangeText={setNotes} maxLength={2000} />
      <GameButton label="Save notes" disabled={busy} onPress={() => saveNotes(notes.trim())} />
    </>}
    {edit === 'remove' && <>
      <ScreenSub>This removes the exercise and its logged sets from this session.</ScreenSub>
      <GameButton label="Confirm removal" tone="berry" disabled={busy} onPress={remove} />
      <ScreenChip label="Keep exercise" onPress={() => setEdit(null)} />
    </>}
  </ScreenCard>;
}

export function ActiveSession({ initial, ended }: { initial: Workout; ended: (finished: boolean) => void }) {
  const { request } = useAccount();
  const router = useRouter();
  const [session, setSession] = useState(initial);
  const [picking, setPicking] = useState(false);
  const [cancel, setCancel] = useState(false);
  const action = useTrainingAction();
  const path = `/workouts/${session.id}`;
  const loggedSets = session.exercises.flatMap(e => e.sets);
  const volumeKg = loggedSets.reduce((sum, s) => sum + (s.reps ?? 0) * Number(s.weightKg ?? 0), 0);
  function change(id: string, fn: (entry: SessionEntry) => SessionEntry) {
    setSession(prev => ({ ...prev, exercises: prev.exercises.map(e => e.id === id ? fn(e) : e) }));
  }
  return <>
    {action.error ? <ErrorState message={action.error} /> : null}
    {picking ? <>
      <GameButton tone="neutral" label="Back to session" disabled={action.busy} onPress={() => setPicking(false)} />
      <Catalog busy={action.busy} onPick={exercise => void action.run(async () => {
        const entry = await request<Omit<SessionEntry, 'sets'>>(`${path}/exercises`, jsonBody('POST', { exerciseId: exercise.id }));
        setSession(prev => ({ ...prev, exercises: [...prev.exercises, { ...entry, sets: [] }] })); setPicking(false);
      })} />
    </> : <>
      <SessionClock startedAt={session.startedAt} />
      <ScreenLabel>{session.name || 'Freestyle workout'}</ScreenLabel>
      <ScreenTopRow left={`${loggedSets.length} sets logged`} right={`${volumeKg.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg volume`} />
      {!session.exercises.length && <ScreenSub>Choose an exercise to log your first set.</ScreenSub>}
      <GameButton label="Add exercise" tone={session.exercises.length ? 'neutral' : 'grass'} disabled={action.busy} onPress={() => setPicking(true)} />
      {session.exercises.map(entry => <EntryCard key={entry.id} entry={entry} busy={action.busy}
        logSet={draft => void action.run(async () => {
          const saved = await request<LoggedSet>(`${path}/sets`, jsonBody('POST', setPayload(entry.id, draft)));
          change(entry.id, e => ({ ...e, sets: [...e.sets, saved] }));
        })}
        saveNotes={notes => void action.run(async () => {
          await request(`${path}/exercises/${entry.id}`, jsonBody('PATCH', { notes }));
          change(entry.id, e => ({ ...e, notes }));
        })}
        remove={() => void action.run(async () => {
          await request(`${path}/exercises/${entry.id}`, { method: 'DELETE' });
          setSession(prev => ({ ...prev, exercises: prev.exercises.filter(e => e.id !== entry.id) }));
        })} />)}
      <GameButton tone="neutral" label="Log sets by voice" disabled={action.busy} onPress={() => router.push({ pathname: '/voicelog', params: { mode: 'workout' } })} />
      <GameButton label="Finish workout" disabled={action.busy || !loggedSets.length} onPress={() => void action.run(async () => {
        await request(`${path}/finish`, { method: 'POST' }); ended(true);
      })} />
      {cancel ? <>
        <ScreenSub>Cancel this workout? It won’t count toward completed progress.</ScreenSub>
        <GameButton label="Confirm cancellation" tone="berry" disabled={action.busy} onPress={() => void action.run(async () => {
          await request(`${path}/cancel`, { method: 'POST' }); ended(false);
        })} />
        <ScreenChip label="Keep training" onPress={() => setCancel(false)} />
      </> : <ScreenChip label="Cancel workout" onPress={() => setCancel(true)} />}
    </>}
  </>;
}
