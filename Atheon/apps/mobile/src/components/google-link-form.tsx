import React, { useState } from 'react';
import { GameButton } from '@/components/pixel-ui';
import { ScreenSub } from '@/components/journey-ui';
import { GoogleCredential } from './google-credential';

export function GoogleLinkForm({ email, request }: {
  email: string;
  request: <T>(path: string, options?: RequestInit) => Promise<T>;
}) {
  const [choosing, setChoosing] = useState(false);
  const [linked, setLinked] = useState(false);
  const [message, setMessage] = useState('');
  async function link(idToken: string) {
    try {
      await request('/auth/google/link', { method: 'POST', body: JSON.stringify({ idToken }) });
      setLinked(true);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to link Google.');
    }
  }
  if (linked) return <ScreenSub>Google is linked to {email}.</ScreenSub>;
  if (!choosing) return <GameButton tone="neutral" label="Link Google to this account" onPress={() => setChoosing(true)} />;
  return <>
    <ScreenSub>Choose the Google account matching {email} to link it to Atheon.</ScreenSub>
    <GoogleCredential onCredential={link} onError={setMessage} />
    {message ? <ScreenSub>{message}</ScreenSub> : null}
    <GameButton tone="neutral" label="Cancel" onPress={() => { setChoosing(false); setMessage(''); }} />
  </>;
}
