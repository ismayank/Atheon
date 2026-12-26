import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAccount } from '@/context/account-context';

type Resource<T> = { loading: true } | { error: string } | { data: T };

export function useApiResource<T>(path: string) {
  const { request } = useAccount();
  const [result, setResult] = useState<Resource<T>>({ loading: true });
  const pending = useRef<AbortController | null>(null);
  const retry = useCallback(() => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setResult({ loading: true });
    request<T>(path, { signal: controller.signal }).then(
      data => { if (!controller.signal.aborted) setResult({ data }); },
      error => { if (!controller.signal.aborted) setResult({ error: error instanceof Error ? error.message : 'Unable to load records.' }); },
    );
  }, [path, request]);
  useFocusEffect(useCallback(() => {
    retry();
    return () => pending.current?.abort();
  }, [retry]));
  return { result, retry };
}
