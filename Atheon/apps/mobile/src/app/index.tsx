import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand-mark';
import { LoadingScreen } from '@/components/loading-screen';
import { PixelIcon } from '@/components/pixel-icon';
import { TEST_ACCOUNT } from '@/config/test-account.local';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { apiHooks, authApi, type AuthPurpose } from '@/services/api-hooks';

const GOOGLE_LOGO_URI = 'https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg';

function RetroButton({
  label,
  bg,
  fg,
  isDay,
  disabled,
  onPress,
}: {
  label: string;
  bg: string;
  fg: string;
  isDay: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const [down, setDown] = useState(false);
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.btnOuter, disabled && { opacity: 0.55 }]}>
      <View pointerEvents="none" style={[styles.btnShadow, { backgroundColor: shadow }]} />
      <View
        style={[
          styles.btnFace,
          {
            backgroundColor: bg,
            borderColor: border,
            transform: [{ translateX: down ? 3 : 0 }, { translateY: down ? 3 : 0 }],
          },
        ]}>
        <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

function RetroGround({ isDay }: { isDay: boolean }) {
  const turf = isDay ? '#35C759' : '#2B8E4A';
  const turfDark = isDay ? '#249A43' : '#1D6B36';
  const soil = isDay ? '#8D5A36' : '#3B2C4A';
  const soilAlt = isDay ? '#734628' : '#2C1F38';
  const border = isDay ? '#111827' : '#050814';
  return (
    <View pointerEvents="none" style={[styles.groundWrap, { borderTopColor: border }]}>
      <View style={styles.groundRow}>
        {Array.from({ length: 18 }).map((_, i) => (
          <View
            key={`at-${i}`}
            style={{ flex: 1, height: 6, backgroundColor: i % 3 === 0 ? turfDark : turf }}
          />
        ))}
      </View>
      <View style={styles.groundRow}>
        {Array.from({ length: 18 }).map((_, i) => (
          <View
            key={`as-${i}`}
            style={{ flex: 1, height: 8, backgroundColor: i % 2 === 0 ? soil : soilAlt }}
          />
        ))}
      </View>
    </View>
  );
}

export default function SignInScreen() {
  const router = useRouter();
  const { mode } = useTheme();
  const { setAuthSession, setEmail: setJourneyEmail } = useJourney();

  const isDay = mode === 'day';
  const skyBg = isDay ? '#EAF6FF' : '#0B1030';
  const cardBg = isDay ? '#FFFFFF' : '#141B44';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  const textPrimary = isDay ? '#111827' : '#FFFFFF';
  const textSecondary = isDay ? '#475569' : '#B8C2D8';

  const [purpose, setPurpose] = useState<AuthPurpose>('LOGIN');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [oauthMsg, setOauthMsg] = useState('');
  const [googleDown, setGoogleDown] = useState(false);

  const handleSendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || busy) return;

    setErrorMsg('');
    setOauthMsg('');
    setBusy(true);
    try {
      await authApi.requestOtp(cleanEmail, purpose);
      setJourneyEmail(cleanEmail);
      router.push('/verify-code' as never);
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? e.message
          : 'Could not send code. Check that the API server is running.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = () => {
    setErrorMsg('');
    apiHooks.continueWithOAuth('google');
    setOauthMsg(
      'Google OAuth hook ready — connect OAuth credentials on the API to enable live sign-in.',
    );
  };

  const enterDevSession = () => {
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
  };

  if (busy) return <LoadingScreen label="Contacting Atheon..." />;

  return (
    <View style={[styles.root, { backgroundColor: skyBg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Hero */}
        <View style={styles.hero}>
          <BrandMark variant="wordmark" width={196} />
          <View style={[styles.kickerChip, { backgroundColor: '#FFD12E', borderColor: border }]}>
            <PixelIcon name="streak" size={12} color="#111827" />
            <Text style={styles.kicker}>PIXEL QUEST FITNESS</Text>
          </View>
        </View>

        {/* Main chunky email-only OTP login card */}
        <View style={styles.cardOuter}>
          <View pointerEvents="none" style={[styles.cardShadow, { backgroundColor: shadow }]} />
          <View style={[styles.cardFace, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={[styles.title, { color: textPrimary }]}>
              {purpose === 'LOGIN' ? 'Sign in to Atheon' : 'Create your account'}
            </Text>
            <Text style={[styles.sub, { color: textSecondary }]}>
              Enter your email or username to receive a one-time verification code.
            </Text>

            <View style={styles.form}>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: '#FFFFFF', borderColor: border, color: '#111827' },
                ]}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Email address"
                placeholderTextColor="#64748B"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={() => void handleSendCode()}
                accessibilityLabel="Email address"
              />

              {errorMsg ? (
                <View style={[styles.errBox, { backgroundColor: '#E52521', borderColor: border }]}>
                  <Text style={styles.errText}>{errorMsg}</Text>
                </View>
              ) : null}

              <RetroButton
                label="SEND CODE"
                bg="#35C759"
                fg="#111827"
                isDay={isDay}
                disabled={!email.trim()}
                onPress={() => void handleSendCode()}
              />

              <View style={styles.orRow}>
                <View style={[styles.orLine, { backgroundColor: isDay ? '#CBD5E1' : '#334155' }]} />
                <Text style={[styles.orText, { color: textSecondary }]}>OR</Text>
                <View style={[styles.orLine, { backgroundColor: isDay ? '#CBD5E1' : '#334155' }]} />
              </View>

              <Pressable
                onPress={handleGoogleSignIn}
                onPressIn={() => setGoogleDown(true)}
                onPressOut={() => setGoogleDown(false)}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                style={styles.btnOuter}>
                <View pointerEvents="none" style={[styles.btnShadow, { backgroundColor: shadow }]} />
                <View
                  style={[
                    styles.googleFace,
                    {
                      backgroundColor: '#FFFFFF',
                      borderColor: border,
                      transform: [{ translateX: googleDown ? 3 : 0 }, { translateY: googleDown ? 3 : 0 }],
                    },
                  ]}>
                  <Image
                    source={{ uri: GOOGLE_LOGO_URI }}
                    style={styles.googleLogo}
                    contentFit="contain"
                  />
                  <Text style={styles.googleText}>Continue with Google</Text>
                </View>
              </Pressable>

              <RetroButton
                label={purpose === 'LOGIN' ? 'CREATE ACCOUNT' : 'HAVE AN ACCOUNT? SIGN IN'}
                bg="#FFD12E"
                fg="#111827"
                isDay={isDay}
                onPress={() => {
                  setErrorMsg('');
                  setPurpose((p) => (p === 'LOGIN' ? 'SIGNUP' : 'LOGIN'));
                }}
              />

              {oauthMsg ? (
                <View style={[styles.infoBox, { backgroundColor: '#2E9BFF', borderColor: border }]}>
                  <Text style={styles.infoText}>{oauthMsg}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {__DEV__ ? (
          <View style={styles.cardOuter}>
            <View pointerEvents="none" style={[styles.cardShadow, { backgroundColor: shadow }]} />
            <View style={[styles.devCard, { backgroundColor: cardBg, borderColor: border }]}>
              <View style={[styles.devTagChip, { backgroundColor: '#FFD12E', borderColor: border }]}>
                <Text style={styles.devTag}>DEV QUICK ENTRY</Text>
              </View>
              <Text style={[styles.devLine, { color: textSecondary }]}>
                {TEST_ACCOUNT.email}
              </Text>
              <RetroButton
                label="ENTER APP"
                bg="#2E9BFF"
                fg="#111827"
                isDay={isDay}
                onPress={enterDevSession}
              />
            </View>
          </View>
        ) : null}

        <Text style={[styles.disclaimer, { color: textSecondary }]}>
          ATEHON provides fitness tracking estimates, not medical advice.
        </Text>
      </ScrollView>

      <RetroGround isDay={isDay} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Space.md,
    paddingTop: 28,
    paddingBottom: 24,
    gap: 14,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  kickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kicker: {
    color: '#111827',
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
  cardOuter: {
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  cardShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 8,
  },
  cardFace: {
    borderWidth: 3,
    borderRadius: 8,
    padding: Space.md,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontFamily: PixelFonts.displayBold,
    textAlign: 'center',
  },
  sub: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: PixelFonts.body,
    textAlign: 'center',
  },
  form: {
    gap: 10,
    marginTop: 4,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 3,
    fontSize: 14.5,
    fontFamily: PixelFonts.bodySemi,
  },
  errBox: {
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
    textAlign: 'center',
  },
  infoBox: {
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  infoText: {
    color: '#111827',
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
    textAlign: 'center',
  },
  btnOuter: {
    position: 'relative',
    paddingRight: 4,
    paddingBottom: 4,
  },
  btnShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  btnFace: {
    minHeight: 46,
    borderWidth: 3,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.md,
  },
  btnText: {
    fontSize: 9.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  orLine: {
    flex: 1,
    height: 2,
  },
  orText: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
  },
  googleFace: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 6,
    borderWidth: 3,
    paddingHorizontal: Space.md,
  },
  googleLogo: {
    width: 20,
    height: 20,
  },
  googleText: {
    color: '#111827',
    fontSize: 14.5,
    fontFamily: PixelFonts.displayBold,
  },
  devCard: {
    borderRadius: 8,
    borderWidth: 3,
    padding: Space.md,
    gap: 8,
    alignItems: 'stretch',
  },
  devTagChip: {
    alignSelf: 'center',
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  devTag: {
    color: '#111827',
    fontSize: 8,
    fontFamily: PixelFonts.pixel,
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
    marginTop: 2,
  },
  groundWrap: {
    borderTopWidth: 3,
    width: '100%',
  },
  groundRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
