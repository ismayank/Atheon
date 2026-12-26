import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { createCoachApi, type VoiceLanguage } from '@/services/sarvam-ai';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { FocusPressable } from './journey-motion';
import { ScreenChip, ScreenSub } from './journey-ui';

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
  return <ScreenChip label={label} active={selected} disabled={disabled} onPress={onPress} />;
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
  const { palette, reduceMotion } = useTheme();
  const label = audio.recording ? `Stop & transcribe (${audio.seconds}s)` : 'Record voice';
  return <View style={orb ? styles.micPanel : styles.row}>
    {orb ? <FocusPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: busy }} disabled={busy} onPress={onPress}
      style={[styles.orb, { borderColor: audio.recording ? palette.signature : palette.grass, backgroundColor: palette.cardSoft }]}>
      <View style={[styles.level, { backgroundColor: audio.recording ? palette.signature : palette.grass,
        transform: [{ scale: reduceMotion ? 1 : 0.5 + 0.5 * audio.level }] }]} />
      <Text style={{ color: palette.text, textAlign: 'center' }}>{label}</Text>
    </FocusPressable> : <Action label={label} onPress={onPress} disabled={busy} />}
    <Action label={language === 'en-IN' ? 'Language: English' : 'Language: Hindi'} disabled={busy || audio.recording}
      onPress={() => changeLanguage(language === 'en-IN' ? 'hi-IN' : 'en-IN')} />
  </View>;
}

export function Status({ busy, error }: { busy: string; error: string }) {
  const { palette } = useTheme();
  return <>{busy ? <ScreenSub>{busy}</ScreenSub> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: palette.error }}>{error}</Text> : null}</>;
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  micPanel: { alignItems: 'center', gap: 8 },
  orb: { width: 144, height: 144, padding: 14, borderRadius: 72, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  level: { width: 36, height: 36, borderRadius: 18 },
  draft: { minHeight: 80, padding: Space.md, borderWidth: 1, borderRadius: Radii.sm, fontFamily: PixelFonts.body, fontSize: 16, textAlignVertical: 'top' },
});
