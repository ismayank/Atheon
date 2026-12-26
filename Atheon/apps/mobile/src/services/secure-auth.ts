import { Platform } from 'react-native';
import type { AuthUser, AuthTokens } from './api-hooks';

const key = 'atehon_auth_session_v1';
export type Session = { user: AuthUser; tokens: AuthTokens };

export async function storeSession(session: Session | null) {
  if (Platform.OS === 'web') {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } else {
    const store = await import('expo-secure-store');
    if (session) await store.setItemAsync(key, JSON.stringify(session));
    else await store.deleteItemAsync(key);
  }
}

export async function loadSession(): Promise<Session | null> {
  const raw =
    Platform.OS === 'web'
      ? sessionStorage.getItem(key)
      : await (await import('expo-secure-store')).getItemAsync(key);
  if (!raw) return null;
  const session: Session = JSON.parse(raw);
  if (
    !session?.user?.id ||
    !session.user.email ||
    !session.tokens?.accessToken ||
    !session.tokens.refreshToken
  ) {
    throw new Error('Invalid saved session. Sign out and sign in again.');
  }
  return session;
}
