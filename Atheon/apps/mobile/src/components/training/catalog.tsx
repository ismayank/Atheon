import React, { useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useMotionValue } from '@/components/journey-motion';
import { ErrorState, GameButton, ScreenCard, ScreenChip, ScreenLabel, ScreenSub, Skeleton } from '@/components/journey-ui';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';
import { useAccount } from '@/context/account-context';
import { useApiResource } from '@/hooks/use-api-resource';
import { exerciseTypes, jsonBody, muscleGroups, pagePath, pageSize, pretty, type Exercise } from '@/services/training';
import { equipmentOptions } from '@/services/api-hooks';
import { Choices, Disclosure, Field, Pager, styles, useTrainingAction } from './controls';

const emptyFilters = { type: '', muscleGroup: '', equipment: '' };

function ExerciseRow({ item, onPick, busy, first }: {
  item: Exercise; onPick?: (exercise: Exercise) => void; busy: boolean; first: boolean;
}) {
  const { palette, reduceMotion } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const reveal = useMotionValue(expanded ? 1 : 0, 140);
  return <View style={{ paddingVertical: Space.sm, borderTopWidth: first ? 0 : 1, borderColor: palette.border }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm }}>
      <View style={{ flex: 1, gap: Space.xs }}>
        <Text style={{ fontFamily: PixelFonts.bodyBold, fontSize: 17, color: palette.text }}>{item.name}</Text>
        <ScreenSub>{[...(item.isCustom ? ['Custom'] : []), ...[item.type, item.primaryMuscleGroup, ...item.equipment].map(pretty)].join(' · ')}</ScreenSub>
      </View>
      {onPick && <GameButton label="Add" style={{ width: 'auto' }} accessibilityLabel={`Add ${item.name}`} disabled={busy} onPress={() => onPick(item)} />}
    </View>
    {(!!item.description || item.instructions.length > 0) && <Disclosure label="Directions"
      accessibilityLabel={`Directions for ${item.name}`} expanded={expanded} onPress={() => setExpanded(!expanded)} />}
    {expanded && <Animated.View style={{ opacity: reduceMotion ? 1 : reveal, gap: Space.xs }}>
      {!!item.description && <ScreenSub>{item.description}</ScreenSub>}
      {item.instructions.map((step, index) => <ScreenSub key={index}>{index + 1}. {step}</ScreenSub>)}
    </Animated.View>}
  </View>;
}

export function Catalog({ onPick, busy = false }: { onPick?: (exercise: Exercise) => void; busy?: boolean }) {
  const { request } = useAccount();
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState(emptyFilters);
  const filterCount = Object.values(filters).filter(Boolean).length;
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
      <View style={styles.row}>
        <GameButton label="Search" style={{ width: 'auto' }} onPress={search} tone={onPick ? 'neutral' : 'grass'} />
        <Disclosure label={`Filters (${filterCount})`} expanded={showFilters} onPress={() => setShowFilters(!showFilters)} />
        {filterCount > 0 && <ScreenChip label="Clear filters" onPress={() => { setFilters(emptyFilters); setPage(0); }} />}
      </View>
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
          setTerm(saved.name); setQ(saved.name); setFilters(emptyFilters);
          setPage(0); setName(''); setCreating(false); retry();
        })} />
      </>}
    </ScreenCard>
    {'loading' in result ? <Skeleton height={64} /> : 'error' in result ? <ErrorState message={result.error} onRetry={retry} /> : <>
      {!result.data.length && <ScreenSub>No matching exercises.</ScreenSub>}
      {result.data.length > 0 && <ScreenCard style={{ paddingVertical: Space.xs }}>
        {result.data.map((item, i) => <ExerciseRow key={item.id} first={i === 0} item={item} onPick={onPick} busy={busy} />)}
      </ScreenCard>}
      <Pager page={page} more={result.data.length === pageSize} change={setPage} />
    </>}
  </>;
}
