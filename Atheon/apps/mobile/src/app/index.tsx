import React, { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { LoadingScreen } from '@/components/loading-screen';
import { JourneyShell } from '@/components/journey-shell';
import { PipMascot } from '@/components/pip-mascot';
import { GameButton } from '@/components/pixel-ui';
import { ScreenTitle, ScreenSub } from '@/components/journey-ui';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { authApi, type AuthPurpose } from '@/services/api-hooks';

export default function SignInScreen() {
  const { palette } = useTheme();
  const router = useRouter();
  const { setChallenge, session, snapshot } = useAccount();
  const [purpose, setPurpose] = useState<AuthPurpose>('LOGIN');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const address = email.trim().toLowerCase();
      await authApi.requestOtp(address, purpose);
      setChallenge({ email: address, purpose });
      router.push('/verify-code');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  if (session && snapshot) return <Redirect href={snapshot.completed ? '/home' : '/goal'} />;
  if (busy) return <LoadingScreen label="Requesting your code..." />;
  const input = [styles.input, { color: palette.text, borderColor: palette.border }];
  return (
    <JourneyShell stepNumber="01">
      <PipMascot mood="cheering" size={88} />
      <ScreenTitle>{purpose === 'LOGIN' ? 'Sign in to Atheon' : 'Create your account'}</ScreenTitle>
      <ScreenSub>
        Use your email to receive a one-time code.
      </ScreenSub>
      <TextInput
        style={input}
        accessibilityLabel="Email address"
        placeholder="Email address"
        placeholderTextColor={palette.muted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        value={email}
        onChangeText={setEmail}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ color: palette.berry }}>
          {error}
        </Text>
      ) : null}
      <GameButton
        label="Send code"
        onPress={submit}
        disabled={!email.trim()}
      />
      <GameButton
        tone="neutral"
        disabled={busy}
        label={
          purpose === 'LOGIN'
              ? 'Create a new account'
              : 'Use an existing account'
        }
        onPress={() => {
          setPurpose(purpose === 'LOGIN' ? 'SIGNUP' : 'LOGIN');
          setError('');
        }}
      />
    </JourneyShell>
  );
}
const styles = StyleSheet.create({
  input: { borderWidth: 2, borderRadius: 12, padding: 12, fontSize: 16 },
});
