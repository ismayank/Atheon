import React, { useState } from 'react';
import { ErrorState, GameButton, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, Skeleton } from '@/components/journey-ui';
import { useAccount } from '@/context/account-context';
import { useApiResource } from '@/hooks/use-api-resource';
import { exerciseTypes, jsonBody, muscleGroups, pagePath, pageSize, pretty, type Exercise } from '@/services/training';
import { equipmentOptions } from '@/services/api-hooks';
import { Choices, Field, Pager, styles, useTrainingAction } from './controls';

export function Catalog({ onPick, busy = false }: { onPick?: (exercise: Exercise) => void; busy?: boolean }) {
  const { request } = useAccount();
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({ type: '', muscleGroup: '', equipment: '' });
  const [showFilters, setShowFilters] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('STRENGTH');
  const [muscle, setMuscle] = useState('FULL_BODY');
  const { result, retry } = useApiResource<Exercise[]>(pagePath('/exercises', page, { q, ...filters }));
  const action = useTrainingAction();
  const search = () => { setQ(term.trim()); setPage(0); };
  return <>
    <ScreenCard style={styles.section}>
      <Field label="Find an exercise" value={term} onChangeText={setTerm} maxLength={150}
        placeholder="Exercise name" returnKeyType="search" onSubmitEditing={search} />
      <GameButton label="Search catalog" onPress={search} />
      <ScreenChip label={showFilters ? 'Hide filters' : 'Filter exercises'} onPress={() => setShowFilters(!showFilters)} />
      {showFilters && ([['type', exerciseTypes], ['muscleGroup', muscleGroups], ['equipment', equipmentOptions]] as const)
        .map(([key, values]) => <React.Fragment key={key}>
          <ScreenLabel>{key === 'muscleGroup' ? 'Muscle group' : key}</ScreenLabel>
          <Choices values={['ALL', ...values]} value={filters[key] || 'ALL'} onChange={v => {
            setFilters({ ...filters, [key]: v === 'ALL' ? '' : v }); setPage(0);
          }} />
        </React.Fragment>)}
      <ScreenChip label={creating ? 'Close custom exercise' : '+ Create custom exercise'} onPress={() => setCreating(!creating)} />
      {creating && <>
        <Field label="Custom exercise name" value={name} onChangeText={setName} maxLength={150} />
        <ScreenLabel>Exercise type</ScreenLabel><Choices values={exerciseTypes} value={type} onChange={setType} />
        <ScreenLabel>Primary muscle</ScreenLabel><Choices values={muscleGroups} value={muscle} onChange={setMuscle} />
        {action.error ? <ErrorState message={action.error} /> : null}
        <GameButton label="Save to catalog" disabled={action.busy || !name.trim()} onPress={() => void action.run(async () => {
          const saved = await request<Exercise>('/exercises', jsonBody('POST', { name: name.trim(), type, primaryMuscleGroup: muscle }));
          setTerm(saved.name); setQ(saved.name); setFilters({ type: '', muscleGroup: '', equipment: '' });
          setPage(0); setName(''); setCreating(false); retry();
        })} />
      </>}
    </ScreenCard>
    {'loading' in result ? <Skeleton height={64} /> : 'error' in result ? <ErrorState message={result.error} onRetry={retry} /> : <>
      {!result.data.length && <ScreenSub>No matching exercises.</ScreenSub>}
      {result.data.map(item => <ScreenCard key={item.id} style={styles.section}>
        <ScreenLabel>{item.name}{item.isCustom ? ' · custom' : ''}</ScreenLabel>
        <ScreenSub>{[item.type, item.primaryMuscleGroup, ...item.equipment].map(pretty).join(' · ')}</ScreenSub>
        {item.description && <ScreenSub>{item.description}</ScreenSub>}
        {item.instructions.length > 0 && <ScreenSub>{item.instructions.join('\n')}</ScreenSub>}
        {onPick && <GameButton label={`Add ${item.name}`} disabled={busy} onPress={() => onPick(item)} />}
      </ScreenCard>)}
      <Pager page={page} more={result.data.length === pageSize} change={setPage} />
    </>}
  </>;
}
