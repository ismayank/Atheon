import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { LoadingScreen } from '@/components/loading-screen';
import { GoogleLinkForm } from '@/components/google-link-form';
import { useTheme } from './theme-context';
import {
  ApiError,
  apiRequest,
  authApi,
  type AuthPurpose,
  onboardingApi,
  type OnboardingInput,
  type OnboardingSnapshot,
} from '@/services/api-hooks';
import { loadSession, storeSession, type Session } from '@/services/secure-auth';
import { createSessionAccess } from '@/services/session-access';
import { bindAccountRequest } from '@/services/account-request';

type Account = {
  challenge: { email: string; purpose: AuthPurpose; offerGoogleLink?: boolean } | null;
  setChallenge: (challenge: Account['challenge']) => void;
  session: Session | null;
  snapshot: OnboardingSnapshot | null;
  login: (session: Session, offerGoogleLink?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  request: <T>(path: string, options?: RequestInit) => Promise<T>;
  save: (input: OnboardingInput) => Promise<void>;
};

const AccountContext = createContext<Account | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('AccountProvider is required.');
  return value;
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  const [challenge, setChallenge] = useState<Account['challenge']>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const current = useRef<Session | null>(null);
  const lastWrite = useRef(Promise.resolve());
  const [session, setSession] = useState<Session | null>(null);
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  async function changeSession(next: Session | null) {
    current.current = next;
    // Serialize native storage writes so sign-out always follows a pending rotation.
    const write = () => storeSession(next);
    const persisted = lastWrite.current.then(write, write);
    lastWrite.current = persisted;
    await persisted;
    if (current.current !== next) return;
    setSession(next);
    if (!next) setSnapshot(null);
  }

  // The factory stores these callbacks; it only dereferences the session when a request runs.
  // eslint-disable-next-line react-hooks/refs
  const [authorized] = useState(() =>
    createSessionAccess({
      current: () => current.current,
      replace: changeSession,
      refresh: async (token) => {
        const { user, tokens } = await authApi.refreshTokens(token);
        return { user, tokens };
      },
      unauthorized: (e) => e instanceof ApiError && e.status === 401,
    }),
  );

  const userId = session?.user.id;
  const request = useCallback(<T,>(path: string, options?: RequestInit) =>
    bindAccountRequest(userId, () => current.current, authorized, apiRequest)<T>(path, options),
  [authorized, userId]);

  async function logoutAll() {
    await request('/auth/logout-all', { method: 'POST' });
    await changeSession(null);
    setChallenge(null);
  }

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const saved = await loadSession();
        if (!active) return;
        current.current = saved;
        setSession(saved);
        const data = saved ? await authorized(saved, onboardingApi.read) : null;
        if (active) setSnapshot(data);
      } catch (e) {
        if (active && !(e instanceof ApiError && e.status === 401 && !current.current)) {
          setError(e instanceof Error ? e.message : 'Could not load your account.');
        }
      } finally {
        if (active) setBusy(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, [attempt, authorized]);

  function reload() {
    setBusy(true);
    setError('');
    setAttempt((n) => n + 1);
  }

  async function logout() {
    const s = current.current;
    setBusy(true);
    setError('');
    try {
      await changeSession(null);
      setSnapshot(null);
      if (s) await authApi.logout(s.tokens.refreshToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish sign-out.');
    } finally {
      setBusy(false);
    }
  }
  if (busy) return <LoadingScreen label="Loading your account..." />;
  if (error)
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 12, backgroundColor: palette.canvas }}>
        <Text accessibilityRole="alert" style={{color: palette.text}}>{error}</Text>
            <Button title="Retry" onPress={reload} />
            <Button title="Sign out" onPress={logout} />
      </View>
    );
  return (
    <AccountContext.Provider
      value={{
        challenge, setChallenge,
        session,
        snapshot,
        logout,
        logoutAll,
        request,
        login: async (s, offerGoogleLink = false) => {
          await changeSession(s);
          setLinkFor(offerGoogleLink ? s.user.id : null);
          setChallenge(null);
          reload();
        },
        save: async (input) => {
          if (!userId) throw new Error('Sign in to save your onboarding.');
          const data = await request<OnboardingSnapshot>('/onboarding', {
            method: 'PUT', body: JSON.stringify(input),
          });
          if (!data.completed) throw new Error('Onboarding was not completed.');
          setSnapshot(data);
        },
      }}
    >
      {linkFor && session?.user.id === linkFor ? (
        <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 16, backgroundColor: palette.canvas }}>
          <Text accessibilityRole="header" style={{ color: palette.text, fontSize: 22 }}>Signed in with email</Text>
          <Text style={{ color: palette.text }}>Google has not been linked. Link it now or keep using email codes.</Text>
          <GoogleLinkForm key={linkFor} email={session.user.email} request={request} />
          <Button title="Continue to Atheon" onPress={() => setLinkFor(null)} />
        </View>
      ) : children}
    </AccountContext.Provider>
  );
}
