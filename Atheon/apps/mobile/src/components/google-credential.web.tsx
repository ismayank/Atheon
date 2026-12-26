import React, { useEffect, useRef, useState } from 'react';
import { ScreenSub } from '@/components/journey-ui';
import type { GoogleCredentialProps } from './google-credential.types';

type Credential = { credential?: string; state?: string };
type GoogleIdentity = {
  initialize(options: { client_id: string; callback: (response: Credential) => void }): void;
  renderButton(element: HTMLElement, options: { type: 'standard'; text: 'continue_with'; state: string }): void;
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
    const fail = () => { script.remove(); reject(new Error('Google sign-in could not load.')); };
    script.onerror = fail;
    script.onload = () => {
      const id = (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
      if (!id) return fail();
      id.initialize({ client_id, callback: result => {
        if (result.state) callbacks.get(result.state)?.(result);
      } });
      resolve(id);
    };
    document.head.appendChild(script);
  }).catch(error => { library = undefined; throw error; });
  return library;
}

export function GoogleCredential({ onCredential, onError }: GoogleCredentialProps) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef({ onCredential, onError });
  useEffect(() => { latest.current = { onCredential, onError }; }, [onCredential, onError]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    let state: string | undefined;
    let pending = false;
    const receive = async (result: Credential) => {
      if (pending) return;
      if (!result.credential) return latest.current.onError('Google did not return a credential.');
      pending = true;
      try { await latest.current.onCredential(result.credential); }
      finally { pending = false; }
    };
    void load(clientId).then(id => {
      if (!active || !container.current) return;
      state = window.crypto.randomUUID();
      callbacks.set(state, receive);
      id.renderButton(container.current, { type: 'standard', text: 'continue_with', state });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (state) callbacks.delete(state); };
  }, []);
  if (!clientId) return <ScreenSub>Google sign-in is not configured for this site.</ScreenSub>;
  if (failed) return <ScreenSub>Google sign-in could not load. Use email or reload this page over HTTPS.</ScreenSub>;
  return <div ref={container} />;
}
