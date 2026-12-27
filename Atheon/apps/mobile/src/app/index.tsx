import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PipMascot } from '@/components/pip-mascot';
import { GameButton } from '@/components/pixel-ui';
import { TEST_ACCOUNT } from '@/config/test-account.local';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { apiHooks } from '@/services/api-hooks';

const GOOGLE_LOGO_URI = 'https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg';

export default function SignInScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { setAuthSession } = useJourney();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [oauthMsg, setOauthMsg] = useState('');

  const handleSignIn = () => {
    const cleanEmail = email.trim().toLowerCase();
    // Local test account only available in dev builds.
    if (
      __DEV__ &&
      cleanEmail === TEST_ACCOUNT.email.toLowerCase() &&
      password === TEST_ACCOUNT.password
    ) {
      setErrorMsg('');
      setAuthSession(
        {
          id: TEST_ACCOUNT.id,
          email: TEST_ACCOUNT.email,
          displayName: TEST_ACCOUNT.displayName,
          avatarUrl: null,
        },
        {
          accessToken: 'local-test-access',
          refreshToken: 'local-test-refresh',
          tokenType: 'Bearer',
          expiresIn: 900,
          refreshTokenExpiresIn: 2592000,
        },
      );
      router.replace('/home' as never);
      return;
    }

    setErrorMsg(
      __DEV__
        ? 'Use the dev test account below, or connect the NestJS OTP API.'
        : 'Sign-in service unavailable. Check your connection and try again.',
    );
  };

  const handleGoogleSignIn = () => {
    setErrorMsg('');
    apiHooks.continueWithOAuth('google');
    setOauthMsg('Google OAuth hook ready — connect OAuth credentials on the API to enable live sign-in.');
  };

  const fillDevAccount = () => {
    setEmail(TEST_ACCOUNT.email);
    setPassword(TEST_ACCOUNT.password);
    setErrorMsg('');
    setOauthMsg('');
  };

  return (
    <JourneyShell stepNumber="01">
      <View style={styles.hero}>
        <PipMascot mood="cheering" size={88} />
        <Text style={[styles.brand, { color: palette.text }]}>ATEHON</Text>
        <Text style={[styles.kicker, { color: palette.grass }]}>PIXEL QUEST FITNESS</Text>
      </View>

      <Text style={[styles.title, { color: palette.text }]}>Ready for your quest?</Text>
      <Text style={[styles.sub, { color: palette.muted }]}>
        Log meals, workouts, water and sleep. Keep your streak steady — rest days count too.
      </Text>

      <View style={styles.form}>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: palette.card, borderColor: palette.border, color: palette.text },
          ]}
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder="Email address"
          placeholderTextColor={palette.subtle}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Email address"
        />

        <TextInput
          style={[
            styles.input,
            { backgroundColor: palette.card, borderColor: palette.border, color: palette.text },
          ]}
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder="Password"
          placeholderTextColor={palette.subtle}
          secureTextEntry
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={handleSignIn}
          accessibilityLabel="Password"
        />

        {errorMsg ? (
          <Text style={[styles.errorText, { color: palette.berry }]}>{errorMsg}</Text>
        ) : null}

        <GameButton label="Sign in" tone="grass" onPress={handleSignIn} />

        <View style={styles.orRow}>
          <View style={[styles.orLine, { backgroundColor: palette.borderStrong }]} />
          <Text style={[styles.orText, { color: palette.subtle }]}>OR</Text>
          <View style={[styles.orLine, { backgroundColor: palette.borderStrong }]} />
        </View>

        <Pressable
          onPress={handleGoogleSignIn}
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          style={({ pressed }) => [
            styles.googleBtn,
            { backgroundColor: '#FFFFFF', borderColor: palette.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Image
            source={{ uri: GOOGLE_LOGO_URI }}
            style={styles.googleLogo}
            contentFit="contain"
          />
          <Text style={styles.googleText}>Continue with Google</Text>
        </Pressable>

        {oauthMsg ? (
          <Text style={[styles.oauthMsg, { color: palette.sky }]}>{oauthMsg}</Text>
        ) : null}
      </View>

      {__DEV__ ? (
        <View
          style={[
            styles.devCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}>
          <Text style={[styles.devTag, { color: palette.coin }]}>DEV ONLY · GITIGNORED</Text>
          <Text style={[styles.devLine, { color: palette.muted }]}>
            {TEST_ACCOUNT.email} / {TEST_ACCOUNT.password}
          </Text>
          <GameButton label="Auto-fill dev account" tone="coin" onPress={fillDevAccount} />
        </View>
      ) : null}

      <Text style={[styles.disclaimer, { color: palette.subtle }]}>
        ATEHON provides fitness tracking estimates, not medical advice.
      </Text>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Space.xs + 2,
    marginBottom: Space.sm,
  },
  brand: {
    fontSize: 28,
    fontFamily: PixelFonts.displayBold,
    letterSpacing: -0.5,
  },
  kicker: {
    fontSize: 9.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 24,
    fontFamily: PixelFonts.displayBold,
    textAlign: 'center',
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: PixelFonts.body,
    textAlign: 'center',
  },
  form: {
    gap: 12,
    marginTop: Space.xs,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: Space.md,
    paddingVertical: 12,
    borderRadius: Radii.card,
    borderWidth: 2,
    fontSize: 15,
    fontFamily: PixelFonts.bodySemi,
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
    textAlign: 'center',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  orLine: {
    flex: 1,
    height: 1.5,
  },
  orText: {
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
  },
  googleBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: Radii.card,
    borderWidth: 2,
    paddingHorizontal: Space.md,
  },
  googleLogo: {
    width: 20,
    height: 20,
  },
  googleText: {
    fontSize: 15,
    fontFamily: PixelFonts.displayBold,
    color: '#171B3A',
  },
  oauthMsg: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
    textAlign: 'center',
  },
  devCard: {
    borderRadius: Radii.card,
    borderWidth: 2,
    padding: Space.md,
    gap: 8,
    marginTop: Space.xs,
  },
  devTag: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    textAlign: 'center',
  },
  devLine: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
    textAlign: 'center',
  },
  disclaimer: {
    fontSize: 11.5,
    fontFamily: PixelFonts.body,
    textAlign: 'center',
    marginTop: Space.sm,
  },
  pressed: {
    opacity: 0.78,
  },
});
