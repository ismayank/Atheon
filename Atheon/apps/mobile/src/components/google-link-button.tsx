import React from 'react';
import { useAccount } from '@/context/account-context';
import { GoogleLinkForm } from './google-link-form';

export function GoogleLinkButton() {
  const { session, request } = useAccount();
  return session ? <GoogleLinkForm key={session.user.id} email={session.user.email} request={request} /> : null;
}
