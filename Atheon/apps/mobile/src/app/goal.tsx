import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { TimezonePicker } from '@/components/timezone-picker';
import { JourneyButton, ScreenChip, ScreenLabel, ScreenSub, ScreenTitle, ScreenTopRow } from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { GOAL_PRESETS, GoalKey } from '@/data/mock-data';
import { equipmentOptions } from '@/services/api-hooks';

const GOAL_KEYS: GoalKey[] = ['bulking', 'cutting', 'maintenance'];

export default function GoalOnboardingScreen() {
  const router = useRouter();
  const { goal, setGoal, settings, setSettings } = useJourney();
  const [diet, setDiet] = useState(settings.dietaryPreferences.join(', '));
  const [allergies, setAllergies] = useState(settings.allergies.join(', '));
  const split = (text: string) => text.split(',').map(item => item.trim()).filter(Boolean);

  return (
    <JourneyShell stepNumber="03">
      <ScreenTopRow left="Calibration" right="Goal" />
      <ScreenTitle>What&apos;s your primary focus?</ScreenTitle>
      <ScreenSub>
        Pick a baseline preset — you can customize every calorie, macro, step, and water target on the next screen.
      </ScreenSub>

      <View style={styles.opts}>
        {GOAL_KEYS.map((key) => {
          const item = GOAL_PRESETS[key];
          const isOn = goal === key;
          return (
            <Pressable
              key={key}
              onPress={() => setGoal(key)}
              style={({ pressed }) => [styles.opt, isOn && styles.optOn, pressed && styles.pressed]}>
              <View style={styles.optTop}>
                <View style={[styles.dot, isOn && styles.dotOn]}>
                  {isOn ? <View style={styles.dotInner} /> : null}
                </View>
                <Text style={styles.optTitle}>{item.name}</Text>
                <Text style={[styles.kcalPill, isOn && { color: JourneyColors.emerald }]}>
                  {item.kcal.toLocaleString('en-IN')} kcal
                </Text>
              </View>
              <Text style={styles.optSub}>{item.desc}</Text>
              <Text style={styles.optMeta}>
                P {item.p}g · C {item.c}g · F {item.f}g · {item.workoutDays}d/wk
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScreenLabel>Preferred units</ScreenLabel>
      <View style={styles.chips}>{(['METRIC', 'IMPERIAL'] as const).map(unit =>
        <ScreenChip key={unit} label={unit} active={settings.unitSystem === unit} onPress={() => setSettings({ ...settings, unitSystem: unit })} />)}</View>
      <ScreenLabel>Dietary preferences (comma separated)</ScreenLabel>
      <TextInput style={styles.input} accessibilityLabel="Dietary preferences" value={diet} onChangeText={setDiet} />
      <ScreenLabel>Food allergies (comma separated)</ScreenLabel>
      <TextInput style={styles.input} accessibilityLabel="Food allergies" value={allergies} onChangeText={setAllergies} />
      <ScreenLabel>Available equipment</ScreenLabel>
      <View style={styles.chips}>{equipmentOptions.map(item => {
        const selected = settings.availableEquipment.includes(item);
        return <ScreenChip key={item} label={item.replace(/_/g, ' ')} active={selected} onPress={() => setSettings({
          ...settings, availableEquipment: selected ? settings.availableEquipment.filter(eq => eq !== item)
            : item === 'NONE' ? ['NONE'] : [...settings.availableEquipment.filter(eq => eq !== 'NONE'), item],
        })} />;
      })}</View>
      <ScreenLabel>Timezone</ScreenLabel>
      <TimezonePicker value={settings.timezone} onChange={timezone => setSettings({ ...settings, timezone })} />
      <View style={styles.spacer} />
      <JourneyButton label="Customize Daily Targets" onPress={() => {
        setSettings({ ...settings, dietaryPreferences: split(diet), allergies: split(allergies), timezone: settings.timezone?.trim() || null });
        router.push('/targets');
      }} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: JourneyColors.borderStrong, color: JourneyColors.text, borderRadius: 8, padding: 10 },
  opts: {
    gap: 10,
    marginTop: 4,
  },
  opt: {
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderRadius: JourneyRadii.m,
    backgroundColor: JourneyColors.card,
    borderWidth: 1.5,
    borderColor: JourneyColors.border,
  },
  optOn: {
    borderColor: JourneyColors.emerald,
    backgroundColor: JourneyColors.emeraldSoft,
  },
  optTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: JourneyColors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: {
    borderColor: JourneyColors.emerald,
    backgroundColor: JourneyColors.emerald,
  },
  dotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0E1230',
  },
  optTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  kcalPill: {
    fontSize: 12.5,
    fontWeight: '700',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  optSub: {
    fontSize: 12.5,
    color: JourneyColors.textMuted,
    paddingLeft: 28,
    fontFamily: JourneyFonts.sans,
  },
  optMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: JourneyColors.textSubtle,
    paddingLeft: 28,
    fontFamily: JourneyFonts.mono,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  pressed: {
    opacity: 0.78,
  },
});
