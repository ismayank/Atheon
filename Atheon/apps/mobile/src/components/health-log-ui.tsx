import React, { useCallback, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { GameButton, ScreenChip, ScreenLabel, ScreenSub } from '@/components/journey-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useAccount } from '@/context/account-context';
import { useTheme } from '@/context/theme-context';
import { shiftDay } from '@/services/health-log';

const message = (error: unknown) => error instanceof Error ? error.message : 'Request failed. Please try again.';
export function useLogRead<T>(path: string) {
  const { request } = useAccount();
  const [version, bump] = useState(0);
  const [result, setResult] = useState<{ path: string; version: number; data?: T; error?: string } | null>(null);
  useFocusEffect(useCallback(() => {
    let current = true;
    setResult(null);
    request<T>(path).then(
      data => { if (current) setResult({ path, version, data }); },
      error => { if (current) setResult({ path, version, error: message(error) }); },
    );
    return () => { current = false; };
  }, [path, request, version]));
  const active = result?.path === path && result.version === version ? result : null;
  return { data: active?.data, error: active?.error, loading: !active, refresh: () => bump(n => n + 1) };
}

export function useLogAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function run(job: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus('');
    try { setStatus(await job()); }
    catch (error) { setStatus(message(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  return { run, busy, status };
}

export const writeJson = (data: unknown, method = 'POST'): RequestInit => ({ method, body: JSON.stringify(data) });
export function ReadState({ state }: { state: { loading: boolean; error?: string; refresh: () => void } }) {
  if (state.loading) return <ScreenSub>Loading…</ScreenSub>;
  if (state.error) return <View style={{ gap: 8 }}><Notice text={state.error} /><GameButton label="Retry" onPress={state.refresh} tone="neutral" /></View>;
  return null;
}

export function Notice({ text }: { text: string }) {
  const { palette } = useTheme();
  return text ? <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>{text}</Text> : null;
}

export function LogField({ label, value, onChange, text = false, maxLength, placeholder }: {
  label: string; value?: string; onChange: (s: string) => void; text?: boolean; maxLength?: number; placeholder?: string;
}) {
  const { palette } = useTheme();
  return <View style={{ gap: 4 }}>
    <ScreenLabel>{label}</ScreenLabel>
    <TextInput accessibilityLabel={label} value={value ?? ''} onChangeText={onChange} maxLength={maxLength}
      keyboardType={text ? 'default' : 'decimal-pad'} placeholder={placeholder} placeholderTextColor={palette.subtle}
      style={{ color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.borderStrong, borderWidth: 1,
        fontFamily: PixelFonts.body, fontSize: 16, borderRadius: Radii.sm, minHeight: 44, paddingHorizontal: Space.md }} />
  </View>;
}

export function useLogPage<T>(path: string) {
  const [page, setPage] = useState(0);
  const size = 12;
  const state = useLogRead<T[]>(`${path}?limit=${size + 1}&offset=${size * page}`);
  return {
    ...state, rows: state.data?.slice(0, size), page, hasNext: (state.data?.length ?? 0) > size,
    setPage, reset: () => { setPage(0); state.refresh(); },
  };
}
export function Pager({ state }: { state: { page: number; setPage: (n: number) => void; hasNext: boolean; loading: boolean } }) {
  if (state.loading || (!state.page && !state.hasNext)) return null;
  return <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    {state.page > 0 && <ScreenChip label="Previous" onPress={() => state.setPage(state.page - 1)} />}
    <ScreenSub>Page {state.page + 1}</ScreenSub>
    {state.hasNext && <ScreenChip label="Next" onPress={() => state.setPage(state.page + 1)} />}
  </View>;
}

export function DayNav({ date, selected, set }: { date: string; selected: string; set: (date: string) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    <ScreenChip label="Previous day" onPress={() => set(shiftDay(date, -1))} />
    {!!selected && <>
      <ScreenChip label="Next day" onPress={() => set(shiftDay(date, 1))} />
      <ScreenChip label="Today" onPress={() => set('')} />
    </>}
  </View>;
}
