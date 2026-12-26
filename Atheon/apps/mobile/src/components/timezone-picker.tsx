import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/context/theme-context';
import { Radii } from '@/constants/journey-theme';

const commonZones = [
  'UTC', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Kathmandu', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Sydney', 'Europe/London', 'Europe/Paris', 'Africa/Johannesburg',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Sao_Paulo', 'Pacific/Auckland',
];

function label(zone: string) {
  return zone === 'Asia/Kolkata' ? 'India (Mumbai, Kolkata) · Asia/Kolkata' : zone.replace(/_/g, ' ');
}

export function TimezonePicker({ value, onChange }: { value: string | null; onChange: (zone: string | null) => void }) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  const zones = useMemo(() => {
    const intl: typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] } = Intl;
    const options = new Set([...commonZones, ...(intl.supportedValuesOf?.('timeZone') ?? [])]);
    options.delete('Asia/Calcutta');
    return [...options];
  }, []);
  const matches = zones.filter(zone => `${label(zone)} ${zone}`.toLowerCase().includes(query.trim().toLowerCase()));
  const close = () => { setOpen(false); setQuery(''); setLimit(12); };
  const choose = (zone: string | null) => { onChange(zone); close(); };
  const text = { color: palette.text };
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose timezone" accessibilityState={{ expanded: open }}
        style={[styles.field, { borderColor: palette.border, backgroundColor: palette.card }]}
        onPress={() => open ? close() : setOpen(true)}>
        <Text style={text}>{value ? label(value) : 'Select timezone (optional)'} {open ? '▴' : '▾'}</Text>
      </Pressable>
      {open && <View style={[styles.field, { borderColor: palette.border, backgroundColor: palette.card }]}>
        <TextInput accessibilityLabel="Search timezones" style={[styles.search, text]}
          placeholder="Search, e.g. Mumbai" placeholderTextColor={palette.muted}
          value={query} onChangeText={s => { setQuery(s); setLimit(12); }} />
        <Pressable accessibilityRole="button" style={styles.option} onPress={() => choose(null)}>
          <Text style={text}>No timezone</Text>
        </Pressable>
        {matches.slice(0, limit).map(zone => (
          <Pressable key={zone} accessibilityRole="button" accessibilityState={{ selected: zone === value }}
            style={styles.option} onPress={() => choose(zone)}>
            <Text style={text}>{label(zone)}</Text>
          </Pressable>
        ))}
        {!matches.length && <Text style={{ color: palette.muted }}>No matching timezone</Text>}
        {matches.length > limit && <Pressable accessibilityRole="button" style={styles.option} onPress={() => setLimit(n => n + 24)}>
          <Text style={text}>Show more timezones</Text>
        </Pressable>}
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 1, borderRadius: Radii.sm, padding: 12 },
  search: { padding: 8, fontSize: 16 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
