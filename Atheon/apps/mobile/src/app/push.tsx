import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { ErrorState, GameButton, ScreenCard, ScreenLabel, ScreenSub, ScreenTitle, Skeleton } from '@/components/journey-ui';
import { Catalog } from '@/components/training/catalog';
import { Disclosure, Field, StudioTabs, useTrainingAction } from '@/components/training/controls';
import { Plans } from '@/components/training/plans';
import { ActiveSession } from '@/components/training/session';
import { useAccount } from '@/context/account-context';
import { useRewards } from '@/context/rewards-context';
import { useApiResource } from '@/hooks/use-api-resource';
import { jsonBody, type Workout } from '@/services/training';

export default function WorkoutScreen() {
  const router = useRouter();
  const { request } = useAccount();
  const { showToast } = useRewards();
  const { result, retry } = useApiResource<{ session: Workout | null }>('/workouts/active');
  const [tab, setTab] = useState('Session');
  const [name, setName] = useState('');
  const action = useTrainingAction();

  async function start(planId?: string) {
    await request('/workouts', jsonBody('POST', planId ? { planId } : { name: name.trim() || undefined }));
    setName(''); setTab('Session'); retry();
  }
  return <JourneyShell stepNumber="05">
    <ScreenLabel>Training</ScreenLabel>
    <ScreenTitle>{tab === 'Session' ? 'Your workout' : tab === 'Plans' ? 'Workout plans' : 'Exercise catalog'}</ScreenTitle>
    <StudioTabs value={tab} onChange={v => {
      if (v === tab) return;
      setTab(v); if (v !== 'Catalog') retry();
    }} />
    {tab === 'Catalog' ? <Catalog /> :
      'loading' in result ? <Skeleton height={80} /> :
      'error' in result ? <ErrorState message={result.error} onRetry={retry} /> :
      tab === 'Plans' ? <Plans start={result.data.session ? undefined : start} /> :
      result.data.session ? <ActiveSession key={result.data.session.id} initial={result.data.session} ended={finished => {
        retry();
        if (finished) {
          showToast('✓ Workout saved');
          router.push('/overload');
        }
      }} /> : <ScreenCard style={{ gap: 10 }}>
        <ScreenSub>Start an empty session to add exercises and log sets as you go.</ScreenSub>
        <Field label="Workout name (optional)" value={name} onChangeText={setName} maxLength={150} />
        {action.error ? <ErrorState message={action.error} onRetry={retry} /> : null}
        <GameButton label="Start freestyle workout" disabled={action.busy} onPress={() => void action.run(() => start())} />
        <GameButton tone="neutral" label="Choose a plan" disabled={action.busy} onPress={() => setTab('Plans')} />
      </ScreenCard>}
    <Disclosure label="View training history & progress" onPress={() => router.push('/overload')} />
  </JourneyShell>;
}
