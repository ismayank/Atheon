import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { offlineStorage } from '@/services/storage';
import { deviceConsent } from '@/services/device-consent';

export function useDeviceConsent(userId?: string) {
  const consent = useMemo(() => deviceConsent(userId, offlineStorage), [userId]);
  const state = useSyncExternalStore(consent.subscribe, consent.get, consent.get);
  useEffect(() => { void consent.load(); }, [consent]);
  return { ...state,
    setHealthConnect: useCallback((v: boolean) => consent.set('healthConnect', v), [consent]),
    setMicEnabled: useCallback((v: boolean) => consent.set('micEnabled', v), [consent]),
  };
}
