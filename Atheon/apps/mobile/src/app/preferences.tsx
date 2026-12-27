import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { JourneyShell } from '@/components/journey-shell';
import { TimezonePicker } from '@/components/timezone-picker';
import { JourneyButton, ScreenCard, ScreenSub, ScreenTitle, ScreenTopRow } from '@/components/journey-ui';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { arcadeTheme, PixelFonts } from '@/constants/journey-theme';
import { cleanSettings, equipment, type Preferences } from '@/services/onboarding';

export default function PreferencesScreen() {
  const { onboarding } = useJourney();
  const { palette } = useTheme();
  const router = useRouter();
  const [error, setError] = useState('');
  const { settings } = onboarding.draft;
  function change(patch: Partial<Preferences>) {
    setError('');
    onboarding.edit({ settings: { ...settings, ...patch } });
  }
  function next() {
    try {
      const cleaned = cleanSettings(settings);
      onboarding.edit({ settings: cleaned, step: 'targets' });
      if (onboarding.phase === 'complete') router.push('/targets');
    } catch (e) { setError(e instanceof Error ? e.message : 'Check your preferences.'); }
  }
  const text = { color: palette.textPrimary };
  const { face, ink } = arcadeTheme(palette.mode);
  const input = [styles.input, text, face, { boxShadow: 'none' }];
  function choice(value: string, checked: boolean, press: () => void) {
    return <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked }}
      onPress={press} style={({ pressed }) => [styles.choice, face, checked && { backgroundColor: '#FFD12E' }, pressed && { opacity: 0.8 }]}>
      <Text style={[{ fontFamily: PixelFonts.bodyBold }, checked ? { color: '#111827' } : text]}>{checked ? '✓ ' : ''}{value.replace(/_/g, ' ').toLowerCase()}</Text>
    </Pressable>;
  }
  return <JourneyShell stepNumber="04">
    <ScreenTopRow left="Calibration" right="Preferences" />
    <ScreenTitle>Your preferences</ScreenTitle>
    <ScreenSub>Choose units and equipment. Diet, allergies and timezone are optional.</ScreenSub>
    <ScreenCard>
      <Text style={text}>Units</Text>
      <View style={styles.row}>{(['METRIC', 'IMPERIAL'] as const).map((unitSystem) => choice(unitSystem, settings.unitSystem === unitSystem, () => change({ unitSystem })))}</View>
      {(['dietaryPreferences', 'allergies'] as const).map((key) => {
        const label = key === 'allergies' ? 'Allergies' : 'Dietary preferences';
        return <View key={key} style={styles.field}>
          <Text style={text}>{label} (comma-separated)</Text>
          <TextInput accessibilityLabel={label} value={settings[key].join(',')} onChangeText={(value) => change({ [key]: value.split(',') })} style={input} />
        </View>;
      })}
      <View style={styles.field}>
        <Text style={text}>Timezone</Text>
        <TimezonePicker value={settings.timezone} onChange={(timezone) => change({ timezone })} />
      </View>
      <Text style={text}>Available equipment</Text>
      <View style={styles.row}>{equipment.map((item) => {
        const selected = settings.availableEquipment.includes(item);
        return choice(item, selected, () => change({ availableEquipment: selected
          ? settings.availableEquipment.filter((v) => v !== item)
          : item === 'NONE' ? ['NONE'] : [...settings.availableEquipment.filter((v) => v !== 'NONE'), item] }));
      })}</View>
    </ScreenCard>
    {error || onboarding.error ? <Text accessibilityRole="alert" style={[text, { borderLeftWidth: 3, borderLeftColor: ink, paddingLeft: 8 }]}>{error || onboarding.error}</Text> : null}
    <JourneyButton label="Customize daily targets" onPress={next} />
    <JourneyButton label="Back to goal" variant="ghost" onPress={() => onboarding.phase === 'setup' ? onboarding.edit({ step: 'goal' }) : router.navigate('/goal')} />
  </JourneyShell>;
}
const styles = StyleSheet.create({
  field: { gap: 4, marginVertical: 8 },
  input: { minHeight: 46, paddingHorizontal: 12, fontFamily: PixelFonts.body, fontSize: 16 },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1.5, borderRadius: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
});
