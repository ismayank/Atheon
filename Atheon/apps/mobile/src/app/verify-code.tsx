import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand-mark';
import { LoadingScreen } from '@/components/loading-screen';
import { PixelIcon } from '@/components/pixel-icon';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { authApi } from '@/services/api-hooks';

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
            key={`ot-${i}`}
            style={{ flex: 1, height: 6, backgroundColor: i % 3 === 0 ? turfDark : turf }}
          />
        ))}
      </View>
      <View style={styles.groundRow}>
        {Array.from({ length: 18 }).map((_, i) => (
          <View
            key={`os-${i}`}
            style={{ flex: 1, height: 8, backgroundColor: i % 2 === 0 ? soil : soilAlt }}
          />
        ))}
      </View>
    </View>
  );
}

export default function VerifyCodeScreen() {
  const { mode } = useTheme();
  const { otpChallenge, setOtpChallenge, setAuthSession } = useJourney();
  const router = useRouter();

  const isDay = mode === 'day';
  const skyBg = isDay ? '#EAF6FF' : '#0B1030';
  const cardBg = isDay ? '#FFFFFF' : '#141B44';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  const textPrimary = isDay ? '#111827' : '#FFFFFF';
  const textSecondary = isDay ? '#475569' : '#B8C2D8';

  const [code, setCode] = useState('');
  const [focus, setFocus] = useState(false);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);

  if (!otpChallenge) return <Redirect href="/" />;
  const { email, purpose } = otpChallenge;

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
        setAuthSession(user, tokens);
        setOtpChallenge(null);
        if (purpose === 'SIGNUP' || !user.displayName?.trim()) {
          router.replace('/setup-profile' as never);
        } else {
          router.replace('/home' as never);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to complete verification.');
    } finally {
      setPending('');
    }
  }

  if (pending) return <LoadingScreen label={pending} />;

  return (
    <View style={[styles.root, { backgroundColor: skyBg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <BrandMark variant="wordmark" width={180} />
          <View style={[styles.kickerChip, { backgroundColor: '#FFD12E', borderColor: border }]}>
            <PixelIcon name="xp" size={12} color="#111827" />
            <Text style={styles.kicker}>ONE-TIME CODE</Text>
          </View>
        </View>

        <View style={styles.cardOuter}>
          <View pointerEvents="none" style={[styles.cardShadow, { backgroundColor: shadow }]} />
          <View style={[styles.cardFace, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={[styles.title, { color: textPrimary }]}>Check your email</Text>
            <Text style={[styles.sub, { color: textSecondary }]}>
              Enter the six-digit code sent to {email}.
            </Text>

            <View style={styles.digits}>
              {Array.from({ length: 6 }, (_, i) => {
                const isActiveCell = focus && i === Math.min(code.length, 5);
                return (
                  <View
                    key={i}
                    accessible={false}
                    style={[
                      styles.cell,
                      {
                        borderColor: isActiveCell ? '#2E9BFF' : border,
                        backgroundColor: isActiveCell ? '#FEF9C3' : '#FFFFFF',
                      },
                    ]}>
                    <Text accessible={false} style={styles.digit}>
                      {code[i] ?? ''}
                    </Text>
                  </View>
                );
              })}
              <TextInput
                accessibilityLabel="Six-digit verification code"
                autoFocus
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                value={code}
                onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
                onSubmitEditing={() => void submit(false)}
                style={[StyleSheet.absoluteFill, { opacity: 0 }]}
              />
            </View>

            {error ? (
              <View
                accessibilityRole="alert"
                style={[styles.errBox, { backgroundColor: '#E52521', borderColor: border }]}>
                <Text style={styles.errText}>{error}</Text>
              </View>
            ) : resent ? (
              <View style={[styles.infoBox, { backgroundColor: '#35C759', borderColor: border }]}>
                <Text style={styles.infoText}>New code requested. Check your inbox.</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <RetroButton
                label="VERIFY CODE"
                bg="#35C759"
                fg="#111827"
                isDay={isDay}
                disabled={code.length !== 6}
                onPress={() => void submit(false)}
              />
              <RetroButton
                label="RESEND CODE"
                bg="#FFD12E"
                fg="#111827"
                isDay={isDay}
                onPress={() => void submit(true)}
              />
              <RetroButton
                label="CHANGE EMAIL"
                bg="#FFFFFF"
                fg="#111827"
                isDay={isDay}
                onPress={() => {
                  setOtpChallenge(null);
                  if (router.canGoBack()) router.back();
                  else router.replace('/');
                }}
              />
            </View>
          </View>
        </View>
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
    paddingTop: 32,
    paddingBottom: 24,
    gap: 14,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: 8,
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
    gap: 12,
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
  digits: {
    flexDirection: 'row',
    gap: 7,
    marginVertical: 6,
    position: 'relative',
  },
  cell: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: 6,
  },
  digit: {
    color: '#111827',
    fontSize: 22,
    fontFamily: PixelFonts.pixel,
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
  actions: {
    gap: 8,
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
  groundWrap: {
    borderTopWidth: 3,
    width: '100%',
  },
  groundRow: {
    flexDirection: 'row',
    width: '100%',
  },
});
