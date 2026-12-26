import React, { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { LoadingScreen } from '@/components/loading-screen';
import { GoogleCredential } from '@/components/google-credential';
import { JourneyShell } from '@/components/journey-shell';
import { BrandMark } from '@/components/brand-mark';
import { Radii } from '@/constants/journey-theme';
import { GameButton } from '@/components/pixel-ui';
import { ScreenTitle, ScreenSub } from '@/components/journey-ui';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { ApiError, authApi, type AuthPurpose } from '@/services/api-hooks';

export default function SignInScreen() {
  const { palette } = useTheme();
  const router = useRouter();
  const { setChallenge, session, snapshot, login } = useAccount();
  const [purpose, setPurpose] = useState<AuthPurpose>('LOGIN');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [offerGoogleLink, setOfferGoogleLink] = useState(false);
  async function google(idToken: string) {
    setError('');
    setBusy(true);
    try {
      const { user, tokens } = await authApi.google(idToken);
      await login({ user, tokens });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.code === 'GOOGLE_LINK_REQUIRED') {
        setPurpose('LOGIN');
        setOfferGoogleLink(true);
      } else {
        setError(e instanceof Error ? e.message : 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const address = email.trim().toLowerCase();
      await authApi.requestOtp(address, purpose);
      setChallenge({ email: address, purpose, offerGoogleLink });
      router.push('/verify-code');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  if (session && snapshot) return <Redirect href={snapshot.completed ? '/home' : '/goal'} />;
  if (busy) return <LoadingScreen label="Contacting Atheon..." />;
  const input = [styles.input, { color: palette.text, borderColor: palette.borderStrong, backgroundColor: palette.card }];
  return (
    <JourneyShell stepNumber="01">
      <BrandMark variant="wordmark" />
      <ScreenTitle>{purpose === 'LOGIN' ? 'Sign in to Atheon' : 'Create your account'}</ScreenTitle>
      <ScreenSub>
        {offerGoogleLink
          ? 'That Google email already has an Atheon account. Enter the same email to sign in with a code. You can then choose whether to link Google.'
          : 'Continue with Google or use your email to receive a one-time code.'}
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
      {!offerGoogleLink && <GoogleCredential onCredential={google} onError={setError} />}
      <GameButton
        tone="neutral"
        disabled={busy}
        label={
          offerGoogleLink ? 'Cancel Google linking' : purpose === 'LOGIN'
              ? 'Create a new account'
              : 'Use an existing account'
        }
        onPress={() => {
          if (offerGoogleLink) setOfferGoogleLink(false);
          else setPurpose(purpose === 'LOGIN' ? 'SIGNUP' : 'LOGIN');
          setError('');
        }}
      />
    </JourneyShell>
  );
}
const styles = StyleSheet.create({
  input: { borderWidth: 2, borderRadius: Radii.md, padding: 12, fontSize: 16 },
});
