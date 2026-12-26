import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { BrandMark } from '@/components/brand-mark';
import { ScreenSub, ScreenTitle } from '@/components/journey-ui';
import { LoadingScreen } from '@/components/loading-screen';
import { GameButton } from '@/components/pixel-ui';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { authApi } from '@/services/api-hooks';
import { Radii } from '@/constants/journey-theme';

export default function VerifyCodeScreen() {
  const { palette } = useTheme();
  const { challenge, setChallenge, login } = useAccount();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [focus, setFocus] = useState(false);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  if (!challenge) return <Redirect href="/" />;
  const { email, purpose } = challenge;
  async function submit(resend: boolean) {
    if (pending || (!resend && code.length !== 6)) return;
    setError('');
    setPending(resend ? 'Requesting a new code...' : 'Verifying your code...');
    try {
      if (resend) {
        await authApi.requestOtp(email, purpose);
        setCode('');
        setResent(true);
      } else {
        const { user, tokens } = await authApi.verifyOtp(email, purpose, code);
        await login({ user, tokens }, challenge?.offerGoogleLink);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to complete verification.');
    } finally {
      setPending('');
    }
  }
  if (pending) return <LoadingScreen label={pending} />;
  return (
    <JourneyShell stepNumber="01">
      <BrandMark variant="wordmark" />
      <ScreenTitle>Check your email</ScreenTitle>
      <ScreenSub>Enter the six-digit code for {email}.</ScreenSub>
      <View style={styles.digits}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} accessible={false} style={[styles.cell, {
            borderColor: focus && i === Math.min(code.length, 5) ? palette.text : palette.border,
            backgroundColor: palette.card,
          }]}>
            <Text accessible={false} style={[styles.digit, { color: palette.text }]}>{code[i]}</Text>
          </View>
        ))}
        <TextInput accessibilityLabel="Six-digit verification code" autoFocus keyboardType="number-pad"
          inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode"
          value={code} onChangeText={text => setCode(text.replace(/\D/g, '').slice(0, 6))}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          onSubmitEditing={() => submit(false)} style={[StyleSheet.absoluteFill, { opacity: 0 }]} />
      </View>
      {error ? <Text accessibilityRole="alert" style={{ color: palette.berry }}>{error}</Text>
        : resent ? <ScreenSub>New code requested. Check your inbox.</ScreenSub> : null}
      <GameButton label="Verify code" disabled={code.length !== 6} onPress={() => submit(false)} />
      <GameButton tone="neutral" label="Resend code" onPress={() => submit(true)} />
      <GameButton tone="neutral" label="Change email" onPress={() => {
        setChallenge(null);
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  digits: { flexDirection: 'row', gap: 6, marginVertical: 12 },
  cell: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: Radii.sm },
  digit: { fontSize: 24, fontWeight: '600' },
});
