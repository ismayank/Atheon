import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { FocusPressable } from '@/components/journey-motion';
import { GameButton, ScreenChip, ScreenLabel } from '@/components/journey-ui';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export function useTrainingAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, run };
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { palette } = useTheme();
  return <View style={styles.field}>
    <ScreenLabel>{label}</ScreenLabel>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={palette.subtle}
      style={[styles.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]} />
  </View>;
}
export function Choices({ values, value, onChange }: { values: readonly string[]; value: string; onChange: (value: string) => void }) {
  return <View style={styles.row}>{values.map(item =>
    <ScreenChip key={item} label={item.replace(/_/g, ' ')} active={value === item} onPress={() => onChange(item)} />
  )}</View>;
}
export function Disclosure({ label, expanded, onPress, accessibilityLabel }: {
  label: string; expanded: boolean; onPress: () => void; accessibilityLabel?: string;
}) {
  const { palette } = useTheme();
  return <FocusPressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ expanded }} onPress={onPress} style={({ pressed }) => [styles.disclosure, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={{ color: palette.text, fontFamily: PixelFonts.bodySemi }}>{label} {expanded ? '−' : '+'}</Text>
  </FocusPressable>;
}
export function Pager({ page, more, change }: { page: number; more: boolean; change: (page: number) => void }) {
  if (!page && !more) return null;
  return <View style={styles.row}>
    <GameButton style={{ width: 'auto' }} tone="neutral" label="Previous" disabled={!page} onPress={() => change(page - 1)} />
    <GameButton style={{ width: 'auto' }} tone="neutral" label="Next" disabled={!more} onPress={() => change(page + 1)} />
  </View>;
}
export const styles = StyleSheet.create({
  field: { gap: 4 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  section: { gap: 10 }, input: { borderWidth: 1, minHeight: 44, padding: 10, borderRadius: 9, fontSize: 16, fontFamily: PixelFonts.body },
  disclosure: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Space.xs, alignSelf: 'flex-start' },
});
