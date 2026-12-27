import { useEffect, useState } from 'react';
import { AppState, Platform, Switch, Text, View } from 'react-native';
import { ScreenCard, ScreenLabel, ScreenSub } from './journey-ui';
import { useTheme } from '@/context/theme-context';
import { nativeReminders, reminders } from '@/services/reminders';
import { type Reminder, reminderTimes } from '@/services/reminder-schedules';

export function ProfileReminders({ owner, disabled }: { owner?: string; disabled: boolean }) {
  const { palette } = useTheme();
  const [scheduled, setScheduled] = useState<Reminder[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!owner || !nativeReminders || disabled) return;
    let active = true;
    const read = () => reminders.list(owner).then(
      ids => { if (active) setScheduled(ids); },
      () => { if (active) setError('Could not read scheduled reminders on this device.'); },
    );
    void read();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void read(); });
    return () => { active = false; sub.remove(); };
  }, [owner, disabled]);

  const toggle = async (kind: Reminder, enabled: boolean) => {
    if (!owner) return;
    setBusy(true);
    setError('');
    try {
      await reminders.set(owner, kind, enabled);
      setScheduled(await reminders.list(owner));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the reminder.');
    } finally { setBusy(false); }
  };
  return <ScreenCard style={{ gap: 8 }}>
    <ScreenLabel>Optional reminders</ScreenLabel>
    {!nativeReminders ? <ScreenSub>{Platform.OS === 'web' ? 'Background reminders are available on iOS and Android, not on the web.' : 'This build does not include a notification scheduler.'}</ScreenSub> : <>
      <ScreenSub>Choose daily reminders on this device. Times are local and approximate; device settings can silence delivery. Signing out cancels them.</ScreenSub>
      {(Object.keys(reminderTimes) as Reminder[]).map(kind => {
        const label = `${reminderTimes[kind].label} · ${reminderTimes[kind].hour}:00`;
        return <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: palette.text }}>{label}</Text>
          <Switch accessibilityLabel={label} value={scheduled?.includes(kind) ?? false}
            disabled={!owner || !scheduled || disabled || busy} onValueChange={on => void toggle(kind, on)} />
        </View>;
      })}
      {error ? <Text accessibilityRole="alert" style={{ color: palette.text }}>{error}</Text> : null}
    </>}
  </ScreenCard>;
}
