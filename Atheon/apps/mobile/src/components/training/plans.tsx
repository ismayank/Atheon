import React, { useRef, useState } from 'react';
import { ErrorState, GameButton, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, Skeleton } from '@/components/journey-ui';
import { useAccount } from '@/context/account-context';
import { useApiResource } from '@/hooks/use-api-resource';
import { jsonBody, numericInput, pagePath, pageSize, type Exercise, type Plan } from '@/services/training';
import { Catalog } from './catalog';
import { Disclosure, Field, Pager, styles, useTrainingAction } from './controls';

const targetFields = [
  ['targetSets', 'Sets', 1, 100], ['targetRepsMin', 'Minimum reps', 1, 1000],
  ['targetRepsMax', 'Maximum reps', 1, 1000], ['restSeconds', 'Rest (seconds)', 0, 86400],
] as const;
type Draft = { key: string; exercise: Exercise; notes: string } & Record<(typeof targetFields)[number][0], string>;

function PlanEditor({ plan, close, saved }: { plan: Plan | null; close: () => void; saved: () => void }) {
  const { request } = useAccount();
  const [name, setName] = useState(plan?.name ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [entries, setEntries] = useState<Draft[]>(() => plan?.exercises.map(e => ({
    key: e.id, exercise: e.exercise, notes: e.notes ?? '', targetSets: String(e.targetSets ?? ''),
    targetRepsMin: String(e.targetRepsMin ?? ''), targetRepsMax: String(e.targetRepsMax ?? ''), restSeconds: String(e.restSeconds ?? ''),
  })) ?? []);
  const [picking, setPicking] = useState(false);
  const nextKey = useRef(0);
  const action = useTrainingAction();
  const update = (key: string, field: string, value: string) =>
    setEntries(prev => prev.map(e => e.key === key ? { ...e, [field]: value } : e));
  function moveUp(i: number) {
    setEntries(prev => { const next = [...prev]; [next[i - 1], next[i]] = [prev[i], prev[i - 1]]; return next; });
  }
  if (picking) return <>
    <GameButton tone="neutral" label="Back to plan draft" onPress={() => setPicking(false)} />
    <Catalog onPick={exercise => {
      setEntries([...entries, { key: `new-${nextKey.current++}`, exercise, notes: '', targetSets: '', targetRepsMin: '', targetRepsMax: '', restSeconds: '' }]);
      setPicking(false);
    }} />
  </>;
  return <>
    <ScreenLabel>{plan ? 'Edit plan' : 'New plan'}</ScreenLabel>
    <ScreenSub>Draft · Save your plan to keep these changes.</ScreenSub>
    <Field label="Plan name" value={name} onChangeText={setName} maxLength={150} />
    <Field label="Description (optional)" value={description} onChangeText={setDescription} maxLength={3000} />
    {entries.map((entry, i) => <ScreenCard key={entry.key} style={styles.section}>
      <ScreenLabel>{i + 1}. {entry.exercise.name}</ScreenLabel>
      {targetFields.map(([key, label]) => <Field key={key} label={label} keyboardType="number-pad" value={entry[key]}
        onChangeText={v => update(entry.key, key, v)} />)}
      <Field label="Exercise notes" value={entry.notes} maxLength={2000} onChangeText={v => update(entry.key, 'notes', v)} />
      {i > 0 && <ScreenChip label="Move up" onPress={() => moveUp(i)} />}
      <ScreenChip label="Remove from plan" onPress={() => setEntries(entries.filter(e => e.key !== entry.key))} />
    </ScreenCard>)}
    <GameButton tone={entries.length ? 'neutral' : 'grass'} label="Add exercise" disabled={action.busy || entries.length >= 100} onPress={() => setPicking(true)} />
    {action.error ? <ErrorState message={action.error} /> : null}
    <GameButton label="Save plan" disabled={action.busy || !name.trim() || !entries.length} onPress={() => void action.run(async () => {
      const exercises = entries.map(e => {
        const targets = Object.fromEntries(targetFields.map(([key, label, min, max]) => [key, numericInput(e[key], `${e.exercise.name}: ${label}`, min, max)]));
        if (targets.targetRepsMin !== undefined && targets.targetRepsMax !== undefined && targets.targetRepsMin > targets.targetRepsMax)
          throw new Error(`${e.exercise.name}: maximum reps must be at least minimum reps.`);
        return { exerciseId: e.exercise.id, notes: e.notes.trim() || undefined, ...targets };
      });
      await request(plan ? `/workout-plans/${plan.id}` : '/workout-plans',
        jsonBody(plan ? 'PUT' : 'POST', { name: name.trim(), description: description.trim(), exercises }));
      saved();
    })} />
    <GameButton tone="neutral" label="Discard draft" disabled={action.busy} onPress={close} />
  </>;
}

export function Plans({ start }: { start?: (id: string) => Promise<void> }) {
  const { request } = useAccount();
  const [page, setPage] = useState(0);
  const { result, retry } = useApiResource<Plan[]>(pagePath('/workout-plans', page));
  const [editing, setEditing] = useState<Plan | null | undefined>(undefined);
  const [archiveId, setArchiveId] = useState('');
  const [detailsId, setDetailsId] = useState('');
  const action = useTrainingAction();
  if (editing !== undefined) return <PlanEditor plan={editing} close={() => setEditing(undefined)}
    saved={() => { setEditing(undefined); setPage(0); retry(); }} />;
  return <>
    <GameButton label="Create workout plan" tone={'data' in result && result.data?.length ? 'neutral' : 'grass'}
      disabled={action.busy} onPress={() => setEditing(null)} />
    {action.error ? <ErrorState message={action.error} /> : null}
    {'loading' in result ? <Skeleton height={64} /> : 'error' in result ? <ErrorState message={result.error} onRetry={retry} /> : <>
      {!result.data.length && <ScreenSub>No plans on this page. Build a plan from the exercise catalog.</ScreenSub>}
      {result.data.map(plan => <ScreenCard key={plan.id} style={styles.section}>
        <ScreenLabel>{plan.name}</ScreenLabel>
        {plan.description && <ScreenSub>{plan.description}</ScreenSub>}
        {start && <GameButton label="Start this plan" disabled={action.busy} onPress={() => void action.run(() => start(plan.id))} />}
        <Disclosure label={`Exercises (${plan.exercises.length})`} expanded={detailsId === plan.id}
          onPress={() => setDetailsId(detailsId === plan.id ? '' : plan.id)} />
        {detailsId === plan.id && plan.exercises.map(e => <ScreenSub key={e.id}>{[e.exercise.name, e.targetSets && `${e.targetSets} sets`,
          e.targetRepsMin != null && `${e.targetRepsMin} reps min`, e.targetRepsMax != null && `${e.targetRepsMax} reps max`,
          e.restSeconds != null && `${e.restSeconds}s rest`, e.notes].filter(Boolean).join(' · ')}</ScreenSub>)}
        <GameButton label="Edit plan" tone="neutral" disabled={action.busy} onPress={() => setEditing(plan)} />
        {archiveId === plan.id ? <>
          <ScreenSub>Archive this plan? Past sessions will stay in your history.</ScreenSub>
          <GameButton label="Confirm archive" tone="berry" disabled={action.busy} onPress={() => void action.run(async () => {
            await request(`/workout-plans/${plan.id}`, { method: 'DELETE' }); setArchiveId(''); setPage(0); retry();
          })} />
          <ScreenChip label="Keep plan" onPress={() => setArchiveId('')} />
        </> : <ScreenChip label="Archive plan" onPress={() => setArchiveId(plan.id)} />}
      </ScreenCard>)}
      <Pager page={page} more={result.data.length === pageSize} change={setPage} />
    </>}
  </>;
}
