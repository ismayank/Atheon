import React, { useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { FocusPressable, useMotionValue } from '@/components/journey-motion';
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

const studioTabs = ['Session', 'Plans', 'Catalog'] as const;
export function StudioTabs({ value, onChange }: { value: string; onChange: (tab: string) => void }) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const slot = width / studioTabs.length;
  const position = useMotionValue(studioTabs.findIndex(tab => tab === value), 170);
  return <View accessibilityRole="tablist" accessibilityLabel="Workout studio" onLayout={e => setWidth(e.nativeEvent.layout.width)}
    style={{ flexDirection: 'row', backgroundColor: palette.card, borderRadius: 3 }}>
    {slot > 0 && <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 4, left: 0, width: slot,
      flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center',
      transform: [{ translateX: Animated.multiply(position, slot) }] }}>
      {[2, 4, 2].map((height, index) => <View key={index} style={{ height, width: 4, backgroundColor: palette.signature }} />)}
    </Animated.View>}
    {studioTabs.map(tab => <FocusPressable key={tab} onPress={() => onChange(tab)} accessibilityRole="tab"
      accessibilityState={{ selected: tab === value }} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: tab === value ? PixelFonts.displayBold : PixelFonts.body, fontSize: 14, color: tab === value ? palette.text : palette.muted }}>{tab}</Text>
    </FocusPressable>)}
  </View>;
}
export function Disclosure({ label, expanded, onPress, accessibilityLabel }: {
  label: string; expanded?: boolean; onPress: () => void; accessibilityLabel?: string;
}) {
  const { palette } = useTheme();
  return <FocusPressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ expanded }} onPress={onPress} style={({ pressed }) => [styles.disclosure, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={{ color: palette.text, fontFamily: PixelFonts.bodySemi }}>{label} {expanded === undefined ? '→' : expanded ? '−' : '+'}</Text>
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
