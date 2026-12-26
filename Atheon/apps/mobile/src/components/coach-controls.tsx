import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { createCoachApi, type VoiceLanguage } from '@/services/sarvam-ai';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { ScreenSub } from './journey-ui';

export function useCoachApi() {
  const { request } = useAccount();
  return useMemo(() => createCoachApi(request), [request]);
}

export function useCoachAction() {
  const lock = useRef(false);
  const mounted = useRef(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const run = useCallback(async (label: string, job: () => Promise<void>) => {
    if (lock.current || !mounted.current) return;
    lock.current = true;
    setBusy(label);
    setError('');
    try { await job(); }
    catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Request failed. Please try again.');
    } finally {
      lock.current = false;
      if (mounted.current) setBusy('');
    }
  }, []);
  return { busy, error, run, mounted };
}

export function Action({ label, onPress, disabled, selected }: {
  label: string; onPress: () => void; disabled?: boolean; selected?: boolean;
}) {
  const { palette } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected }}
    disabled={disabled} onPress={onPress} style={[styles.button, {
      borderColor: selected ? palette.grass : palette.borderStrong, backgroundColor: palette.cardSoft, opacity: disabled ? 0.5 : 1,
    }]}><Text style={{ color: palette.text, fontWeight: '600' }}>{label}</Text></Pressable>;
}

export function Draft({ value, onChangeText, placeholder, disabled, maxLength }: {
  value: string; onChangeText: (s: string) => void; placeholder: string; disabled: boolean; maxLength: number;
}) {
  const { palette } = useTheme();
  return <TextInput accessibilityLabel={placeholder} multiline value={value} editable={!disabled} maxLength={maxLength}
    onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={palette.muted}
    style={[styles.draft, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.borderStrong }]} />;
}

export function MicControls({ audio, language, changeLanguage, onPress, busy, orb }: {
  audio: ReturnType<typeof useLiveAudio>; language: VoiceLanguage; changeLanguage: (l: VoiceLanguage) => void;
  onPress: () => void; busy: boolean; orb?: boolean;
}) {
  const { palette } = useTheme();
  const label = audio.recording ? `Stop & transcribe (${audio.seconds}s)` : 'Record voice';
  return <View style={orb ? styles.micPanel : styles.row}>
    {orb ? <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={onPress}
      style={[styles.orb, { borderColor: audio.recording ? palette.berry : palette.grass, backgroundColor: palette.cardSoft }]}>
      <View style={[styles.level, { backgroundColor: audio.recording ? palette.berry : palette.grass,
        transform: [{ scale: 0.5 + 0.5 * audio.level }] }]} />
      <Text style={{ color: palette.text, textAlign: 'center' }}>{label}</Text>
    </Pressable> : <Action label={label} onPress={onPress} disabled={busy} />}
    <Action label={language === 'en-IN' ? 'Language: English' : 'Language: Hindi'} disabled={busy || audio.recording}
      onPress={() => changeLanguage(language === 'en-IN' ? 'hi-IN' : 'en-IN')} />
  </View>;
}

export function Status({ busy, error }: { busy: string; error: string }) {
  const { palette } = useTheme();
  return <>{busy ? <ScreenSub>{busy}</ScreenSub> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: palette.text }}>{error}</Text> : null}</>;
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  micPanel: { alignItems: 'center', gap: 8 },
  orb: { width: 144, height: 144, padding: 14, borderRadius: 72, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  level: { width: 36, height: 36, borderRadius: 18 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  draft: { minHeight: 60, padding: 10, borderWidth: 1, borderRadius: 10 },
});
