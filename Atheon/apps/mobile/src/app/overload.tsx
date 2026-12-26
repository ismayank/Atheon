import React, { useState } from 'react';
import { JourneyShell } from '@/components/journey-shell';
import { ErrorState, KeyValueRow, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, ScreenTitle, ScreenTopRow, Skeleton } from '@/components/journey-ui';
import { Choices, Disclosure, Pager, styles } from '@/components/training/controls';
import { useApiResource } from '@/hooks/use-api-resource';
import { pagePath, pageSize, pretty, summarizeSet, type Progress, type Workout } from '@/services/training';

function SessionHistory() {
  const [status, setStatus] = useState('COMPLETED');
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState('');
  const { result, retry } = useApiResource<Workout[]>(pagePath('/workouts/history', page, { status }));
  return <>
    <Choices values={['COMPLETED', 'CANCELLED']} value={status} onChange={v => { setStatus(v); setPage(0); setExpanded(''); }} />
    {'loading' in result ? <Skeleton height={64} /> : 'error' in result ? <ErrorState message={result.error} onRetry={retry} /> : <>
      {!result.data.length && <ScreenSub>No {pretty(status)} workouts on this page.</ScreenSub>}
      {result.data.map(s => <ScreenCard key={s.id} style={styles.section}>
        <ScreenLabel>{s.name || 'Freestyle workout'}</ScreenLabel>
        <ScreenSub>{new Date(s.startedAt).toLocaleString()} · {s.exercises.reduce((n, e) => n + e.sets.length, 0)} sets
          {s.durationSeconds != null ? ` · ${Math.floor(s.durationSeconds / 60)}m ${s.durationSeconds % 60}s` : ''}</ScreenSub>
        <Disclosure label="Session details" expanded={expanded === s.id} onPress={() => setExpanded(expanded === s.id ? '' : s.id)} />
        {expanded === s.id && (!s.exercises.length ? <ScreenSub>No exercises recorded.</ScreenSub> :
          s.exercises.map(e => <React.Fragment key={e.id}>
            <ScreenLabel>{e.exerciseName}</ScreenLabel>
            {e.notes && <ScreenSub>{e.notes}</ScreenSub>}
            {!e.sets.length && <ScreenSub>No sets recorded.</ScreenSub>}
            {e.sets.map(set => <ScreenSub key={set.id}>Set {set.setNumber} · {summarizeSet(set)}</ScreenSub>)}
          </React.Fragment>))}
      </ScreenCard>)}
      <Pager page={page} more={result.data.length === pageSize} change={setPage} />
    </>}
  </>;
}

function TrainingProgress() {
  const [period, setPeriod] = useState('28 days');
  const [exercise, setExercise] = useState('');
  const [page, setPage] = useState(0);
  const { result, retry } = useApiResource<Progress>(`/workouts/progress?days=${parseInt(period, 10)}`);
  const data = 'data' in result ? result.data : undefined;
  const exercises = new Map(data?.performance.map(p => [p.exerciseId, p.exerciseName]));
  const selected = exercises.has(exercise) ? exercise : exercises.keys().next().value;
  const rows = data?.performance.filter(p => p.exerciseId === selected).reverse() ?? [];
  return <>
    <Choices values={['7 days', '28 days', '90 days']} value={period} onChange={v => { setPeriod(v); setPage(0); }} />
    {'loading' in result ? <Skeleton height={64} /> : 'error' in result ? <ErrorState message={result.error} onRetry={retry} /> : data && <>
      <ScreenCard>
        <KeyValueRow first label="Completed workouts with sets" value={String(data.completedWorkoutsWithSets)} />
        <KeyValueRow label="Total volume" value={data.volumeKg == null ? 'Not recorded' : `${data.volumeKg.toLocaleString()} kg`} />
        {Object.entries(data.setsByPrimaryMuscle).map(([group, n]) => <KeyValueRow key={group} label={pretty(group)} value={`${n} sets`} />)}
      </ScreenCard>
      {!rows.length ? <ScreenSub>No completed sets in this period. Finish a workout to see exercise trends.</ScreenSub> : <>
        <ScreenLabel>Performance by exercise</ScreenLabel>
        {Array.from(exercises, ([id, name]) => <ScreenChip key={id} label={name} active={selected === id} onPress={() => { setExercise(id); setPage(0); }} />)}
        {rows.slice(page * pageSize, (page + 1) * pageSize).map(p => <ScreenCard key={p.workoutId} style={styles.section}>
          <ScreenLabel>{new Date(p.startedAt).toLocaleString()}</ScreenLabel>
          <KeyValueRow first label="Completed sets" value={String(p.completedSets)} />
          {p.maxWeightKg != null && <KeyValueRow label="Heaviest load" value={`${p.maxWeightKg} kg`} />}
          {p.maxReps != null && <KeyValueRow label="Most reps in a set" value={String(p.maxReps)} />}
          {p.volumeKg != null && <KeyValueRow label="Volume" value={`${p.volumeKg.toLocaleString()} kg`} />}
          {p.durationSeconds != null && <KeyValueRow label="Duration" value={`${p.durationSeconds} s`} />}
          {p.distanceMeters != null && <KeyValueRow label="Distance" value={`${p.distanceMeters} m`} />}
        </ScreenCard>)}
        <Pager page={page} more={rows.length > (page + 1) * pageSize} change={setPage} />
      </>}
    </>}
  </>;
}

export default function ProgressScreen() {
  const [tab, setTab] = useState('Progress');
  return <JourneyShell stepNumber="06">
    <ScreenTopRow left="Training" right="Workout insights" />
    <ScreenTitle>{tab === 'History' ? 'Session history' : 'Your progress'}</ScreenTitle>
    <Choices values={['Progress', 'History']} value={tab} onChange={setTab} />
    {tab === 'Progress' ? <TrainingProgress /> : <SessionHistory />}
  </JourneyShell>;
}
