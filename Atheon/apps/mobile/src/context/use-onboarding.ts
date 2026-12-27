import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { GOAL_PRESETS } from '@/data/mock-data';
import { onboardingApi } from '@/services/api-hooks';
import { defaultSettings, draftKey, restoreDraft, targetsFrom, type Draft } from '@/services/onboarding';
import { onboardingSession } from '@/services/onboarding-session';
import { offlineStorage } from '@/services/storage';

export function useOnboarding(userId?: string, token?: string) {
  const session = useMemo(() => {
    const key = draftKey(userId ?? '');
    const presets = { bulking: targetsFrom(GOAL_PRESETS.bulking), cutting: targetsFrom(GOAL_PRESETS.cutting), maintenance: targetsFrom(GOAL_PRESETS.maintenance) };
    return onboardingSession({
      initial: { goal: 'maintenance', settings: defaultSettings, targets: presets.maintenance, step: 'goal' },
      read: () => onboardingApi.read(token!),
      save: (input) => onboardingApi.save(token!, input),
      updateWaterGoal: value => onboardingApi.updateWaterGoal(token!, value),
      readDraft: () => offlineStorage.getItem<Draft | null>(key, null),
      writeDraft: (draft) => offlineStorage.setItemStrict(key, draft),
      clearDraft: () => offlineStorage.removeItem(key),
      restore: (snapshot, saved) => restoreDraft(snapshot, saved, presets),
      presets,
    });
  }, [userId, token]);
  const state = useSyncExternalStore(session.subscribe, session.get, session.get);
  useEffect(() => { if (userId && token) void session.load(); }, [session, userId, token]);
  return { ...state, ...session };
}
