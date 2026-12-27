import { useCallback } from 'react';
import { apiRequest, currentApiSession } from '@/services/api-hooks';
import { useJourney } from './journey-context';

/** Route older account-bound controls through the same rotating session as the app. */
export function useAccount() {
  const { authUser, authTokens } = useJourney();
  const id = authUser?.id;
  const request = useCallback(<T,>(path: string, options: RequestInit = {}) => {
    const session = currentApiSession();
    if (!session || session.user.id !== id) throw new Error('Account changed. Sign in again.');
    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${session.tokens.accessToken}`);
    return apiRequest<T>(path, { ...options, headers });
  }, [id]);
  return { session: authUser && authTokens ? { user: authUser, tokens: authTokens } : null, request };
}
