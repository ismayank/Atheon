import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';
import type { GoogleCredentialProps } from './google-credential.types';

type Credential = { credential?: string; state?: string };
type GoogleIdentity = {
  initialize(options: { client_id: string; callback: (response: Credential) => void }): void;
  renderButton(
    element: HTMLElement,
    options: { type: 'standard'; text: 'continue_with'; state: string; width?: number },
  ): void;
};
const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const callbacks = new Map<string, (result: Credential) => void>();
let library: Promise<GoogleIdentity> | undefined;

function load(client_id: string) {
  if (!window.isSecureContext) return Promise.reject<GoogleIdentity>(new Error('HTTPS is required.'));
  if (library) return library;
  library = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const fail = () => {
      script.remove();
      reject(new Error('Google sign-in could not load.'));
    };
    script.onerror = fail;
    script.onload = () => {
      const id = (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google
        ?.accounts?.id;
      if (!id) return fail();
      id.initialize({
        client_id,
        callback: (result) => {
          if (result.state) callbacks.get(result.state)?.(result);
        },
      });
      resolve(id);
    };
    document.head.appendChild(script);
  }).catch((error) => {
    library = undefined;
    throw error;
  });
  return library;
}

export function GoogleCredential({ onCredential, onError }: GoogleCredentialProps) {
  const { mode } = useTheme();
  const isDay = mode === 'day';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';

  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ onCredential, onError });
  useEffect(() => {
    latest.current = { onCredential, onError };
  }, [onCredential, onError]);

  const [failed, setFailed] = useState(false);
  const [down, setDown] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    let state: string | undefined;
    let pending = false;
    const receive = async (result: Credential) => {
      if (pending) return;
      if (!result.credential) return latest.current.onError('Google did not return a credential.');
      pending = true;
      try {
        await latest.current.onCredential(result.credential);
      } finally {
        pending = false;
      }
    };
    void load(clientId)
      .then((id) => {
        if (!active || !container.current) return;
        state = window.crypto.randomUUID();
        callbacks.set(state, receive);
        id.renderButton(container.current, {
          type: 'standard',
          text: 'continue_with',
          state,
          width: 400,
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (state) callbacks.delete(state);
    };
  }, []);

  const handleFallbackPress = () => {
    if (!clientId) {
      latest.current.onError(
        'Google sign-in is not configured yet. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to apps/mobile/.env.',
      );
      return;
    }
    if (failed) {
      latest.current.onError(
        'Google sign-in could not load. Use email or reload this page over HTTPS.',
      );
    }
  };

  return (
    <View style={styles.btnOuter}>
      <View pointerEvents="none" style={[styles.btnShadow, { backgroundColor: shadow }]} />
      <Pressable
        onPress={handleFallbackPress}
        onPressIn={() => setDown(true)}
        onPressOut={() => setDown(false)}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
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
        <Text style={styles.btnText}>CONTINUE WITH GOOGLE</Text>
      </Pressable>
      {clientId && !failed ? (
        <div
          ref={container}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.01,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        />
      ) : null}
    </View>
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
