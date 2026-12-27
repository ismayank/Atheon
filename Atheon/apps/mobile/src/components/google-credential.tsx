import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';
import type { GoogleCredentialProps } from './google-credential.types';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export function GoogleCredential({ onCredential, onError }: GoogleCredentialProps) {
  const { mode } = useTheme();
  const isDay = mode === 'day';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';

  const [busy, setBusy] = useState(false);
  const [down, setDown] = useState(false);
  const active = useRef(false);
  const pending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function choose() {
    if (!webClientId || (Platform.OS === 'ios' && !iosClientId)) {
      onError('Google sign-in is not configured for this build.');
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const { GoogleSignin, isSuccessResponse } = await import(
        '@react-native-google-signin/google-signin'
      );
      GoogleSignin.configure({ webClientId, iosClientId, offlineAccess: false });
      if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
      if (!active.current) return;
      const result = await GoogleSignin.signIn();
      if (!active.current || !isSuccessResponse(result)) return;
      if (!result.data.idToken) throw new Error('Missing ID token');
      await onCredential(result.data.idToken);
    } catch {
      if (active.current) {
        onError(
          'Google sign-in was unavailable. Check your development build and Google configuration, or use email.',
        );
      }
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={() => void choose()}
      disabled={busy}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      style={[styles.btnOuter, busy && { opacity: 0.55 }]}>
      <View pointerEvents="none" style={[styles.btnShadow, { backgroundColor: shadow }]} />
      <View
        style={[
          styles.btnFace,
          {
            backgroundColor: '#FFFFFF',
            borderColor: border,
            transform: [{ translateX: down ? 3 : 0 }, { translateY: down ? 3 : 0 }],
          },
        ]}>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <Path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
          />
          <Path
            fill="#FBBC05"
            d="M5.27 14.29a7.17 7.17 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z"
          />
          <Path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
          />
        </Svg>
        <Text style={styles.btnText}>
          {busy ? 'CONTACTING GOOGLE...' : 'CONTINUE WITH GOOGLE'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btnOuter: {
    position: 'relative',
    width: '100%',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: Space.md,
  },
  btnText: {
    color: '#111827',
    fontSize: 9.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
});
