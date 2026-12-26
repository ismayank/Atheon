import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { GameButton } from '@/components/pixel-ui';
import { ScreenSub } from '@/components/journey-ui';
import type { GoogleCredentialProps } from './google-credential.types';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export function GoogleCredential({ onCredential, onError }: GoogleCredentialProps) {
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const pending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  if (!webClientId || (Platform.OS === 'ios' && !iosClientId)) {
    return <ScreenSub>Google sign-in is not configured for this build.</ScreenSub>;
  }
  async function choose() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
      GoogleSignin.configure({ webClientId, iosClientId, offlineAccess: false });
      if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
      if (!active.current) return;
      const result = await GoogleSignin.signIn();
      if (!active.current || !isSuccessResponse(result)) return;
      if (!result.data.idToken) throw new Error('Missing ID token');
      await onCredential(result.data.idToken);
    } catch {
      if (active.current) onError('Google sign-in was unavailable. Check your development build and Google configuration, or use email.');
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  }
  return <GameButton tone="neutral" label={busy ? 'Contacting Google…' : 'Continue with Google'} disabled={busy} onPress={choose} />;
}
