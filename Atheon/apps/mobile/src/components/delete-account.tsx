import { useState } from 'react';
import { Alert, Platform, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { GameButton, ScreenCard, ScreenLabel, ScreenSub } from './journey-ui';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { apiRequest, currentApiSession } from '@/services/api-hooks';
import { activateReminderOwner } from '@/services/reminders';
import { offlineStorage } from '@/services/storage';

export function DeleteAccount({ disabled, setBusy }: { disabled: boolean; setBusy: (busy: boolean) => void }) {
  const { authUser, authTokens, clearAuthSession } = useJourney();
  const { palette } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');

  const erase = async () => {
    if (disabled || typed !== 'DELETE' || !authUser || !authTokens || currentApiSession()?.user.id !== authUser.id) return;
    setBusy(true);
    setError('');
    try {
      // Cancel on this device before deletion so an OS failure remains retryable.
      await activateReminderOwner();
      if (currentApiSession()?.user.id !== authUser.id) throw new Error('Account changed.');
      const result = await apiRequest<{ deleted: boolean }>('/profile/account', {
        method: 'DELETE', headers: { Authorization: `Bearer ${authTokens.accessToken}` },
        body: JSON.stringify({ confirmation: typed }),
      });
      if (result?.deleted !== true) throw new Error('The server did not confirm deletion.');
      if (currentApiSession()?.user.id === authUser.id) {
        let localError = false;
        try { await offlineStorage.clearAllStrict(); } catch { localError = true; }
        try { await clearAuthSession(); } catch { localError = true; }
        const message = localError
          ? 'Your server account was deleted. Local cleanup did not finish; clear this app’s storage in device or browser settings.'
          : 'Your account and stored records have been permanently deleted.';
        if (Platform.OS === 'web') window.alert(message);
        else Alert.alert('Account deleted', message);
        router.replace('/');
      }
    } catch (e) {
      if (currentApiSession()?.user.id === authUser.id) {
        await activateReminderOwner(authUser.id).catch(() => {});
      }
      setError(e instanceof Error ? e.message : 'Could not confirm deletion. Check your connection and try again.');
    } finally { setBusy(false); }
  };
  return <ScreenCard style={{ gap: 10 }}>
    <ScreenLabel>Permanent account deletion</ScreenLabel>
    {!open ? <GameButton label="Delete my account…" tone="neutral" disabled={disabled || !authUser}
      onPress={() => { setTyped(''); setError(''); setOpen(true); }} /> : <>
      <ScreenSub>Delete {authUser?.email} and its server records permanently? This includes workouts, meals, profile, rewards, and Coach history. Delete enrolled cloud voices first. Files you exported and data from other apps are not erased. Continuing cancels reminders on this device even if deletion is blocked.</ScreenSub>
      <Text style={{ color: palette.text }}>Sign in within the last 10 minutes, then type DELETE to confirm. This cannot be undone.</Text>
      <TextInput accessibilityLabel="Type DELETE to confirm permanent account deletion" value={typed}
        editable={!disabled} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false}
        style={{ color: palette.text, padding: 10, borderWidth: 1, borderColor: palette.border, borderRadius: 8 }} />
      <GameButton label="Permanently delete account" tone="neutral" disabled={disabled || typed !== 'DELETE'} onPress={() => void erase()} />
      <GameButton label="Cancel" tone="neutral" disabled={disabled} onPress={() => { setTyped(''); setOpen(false); }} />
      {error ? <Text accessibilityRole="alert" style={{ color: palette.text }}>{error}</Text> : null}
    </>}
  </ScreenCard>;
}
