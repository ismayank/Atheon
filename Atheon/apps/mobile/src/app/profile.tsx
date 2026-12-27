import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PipMascot } from '@/components/pip-mascot';
import { GameButton } from '@/components/pixel-ui';
import {
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenSub,
  ScreenTitle,
} from '@/components/journey-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';
import { GOAL_PRESETS } from '@/data/mock-data';
import { offlineStorage } from '@/services/storage';

export default function ProfileScreen() {
  const router = useRouter();
  const { palette, mode, setMode, hapticsEnabled, setHapticsEnabled, soundEnabled, setSoundEnabled } =
    useTheme();
  const { authUser, goal, targets, logout, healthConnect, micEnabled, loggedMeals, steps, waterL, sleepHours } =
    useJourney();
  const { showToast, resetRewards } = useRewards();

  const [displayName, setDisplayName] = useState(authUser?.displayName ?? 'Mayank');
  const [age, setAge] = useState('23');
  const [heightCm, setHeightCm] = useState('176');
  const [weightKg, setWeightKg] = useState('72');
  const [waterReminder, setWaterReminder] = useState(true);
  const [workoutReminder, setWorkoutReminder] = useState(true);
  const [bedtimeReminder, setBedtimeReminder] = useState(false);

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      goal,
      targets,
      steps,
      waterL,
      sleepHours,
      mealsCount: loggedMeals.length,
    };
    showToast(`Data ready (${Object.keys(payload).length} sections exported)`);
  };

  const handleConfirmSignOut = () => {
    const run = async () => {
      await logout();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      'Sign out?',
      'This revokes your session and clears SecureStore and cached offline data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: run },
      ],
    );
  };

  const handleDeleteAccount = () => {
    const run = async () => {
      await offlineStorage.clearAll();
      resetRewards();
      await logout();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      'Delete local account data?',
      'All cached logs, quests and session tokens on this device will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: run },
      ],
    );
  };

  return (
    <JourneyShell stepNumber="17">
      <View style={styles.heroCard}>
        <PipMascot mood="idle" size={62} />
        <View style={{ flex: 1 }}>
          <ScreenTitle>{displayName || 'ATEHON Athlete'}</ScreenTitle>
          <ScreenSub>{authUser?.email ?? 'Local test session'}</ScreenSub>
        </View>
      </View>

      {/* Theme, Haptics & Sound */}
      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Appearance &amp; Feel</ScreenLabel>
        <View style={styles.chips}>
          <ScreenChip
            label="Night Theme"
            active={mode === 'night'}
            color={palette.dusk}
            onPress={() => setMode('night')}
          />
          <ScreenChip
            label="Day Theme"
            active={mode === 'day'}
            color={palette.sky}
            onPress={() => setMode('day')}
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Haptics</Text>
          <Switch
            value={hapticsEnabled}
            onValueChange={setHapticsEnabled}
            trackColor={{ false: palette.border, true: palette.textSecondary }}
            thumbColor={palette.textPrimary}
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Sound effects</Text>
          <Switch
            value={soundEnabled}
            onValueChange={setSoundEnabled}
            trackColor={{ false: palette.border, true: palette.textSecondary }}
            thumbColor={palette.textPrimary}
          />
        </View>
      </ScreenCard>

      {/* Biometrics */}
      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Personal Details</ScreenLabel>
        <TextInput
          style={[styles.input, { backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.text }]}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Name"
          placeholderTextColor={palette.subtle}
        />
        <View style={styles.row3}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.text }]}
            value={age}
            onChangeText={setAge}
            placeholder="Age"
            placeholderTextColor={palette.subtle}
            keyboardType="number-pad"
          />
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.text }]}
            value={heightCm}
            onChangeText={setHeightCm}
            placeholder="cm"
            placeholderTextColor={palette.subtle}
            keyboardType="number-pad"
          />
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.text }]}
            value={weightKg}
            onChangeText={setWeightKg}
            placeholder="kg"
            placeholderTextColor={palette.subtle}
            keyboardType="number-pad"
          />
        </View>
      </ScreenCard>

      {/* Optional Reminders */}
      <ScreenCard style={{ gap: 6 }}>
        <ScreenLabel>Optional Reminders</ScreenLabel>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Water reminders</Text>
          <Switch value={waterReminder} onValueChange={setWaterReminder} trackColor={{ false: palette.border, true: palette.textSecondary }} thumbColor={palette.textPrimary} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Workout reminders</Text>
          <Switch value={workoutReminder} onValueChange={setWorkoutReminder} trackColor={{ false: palette.border, true: palette.textSecondary }} thumbColor={palette.textPrimary} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Bedtime reminders</Text>
          <Switch value={bedtimeReminder} onValueChange={setBedtimeReminder} trackColor={{ false: palette.border, true: palette.textSecondary }} thumbColor={palette.textPrimary} />
        </View>
      </ScreenCard>

      {/* Shortcuts */}
      <ScreenCard style={{ gap: 2 }}>
        <ScreenLabel>Account &amp; Sensors</ScreenLabel>
        <Pressable onPress={() => router.push('/permissions')} style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: palette.muted }]}>Health &amp; Mic</Text>
          <Text style={[styles.metaVal, { color: palette.grass }]}>
            {healthConnect ? 'Health On' : 'Health Off'} · {micEnabled ? 'Mic On' : 'Mic Off'} ›
          </Text>
        </Pressable>
        <Pressable onPress={() => router.push('/targets')} style={[styles.metaRow, { borderTopWidth: 1.5, borderTopColor: palette.border }]}>
          <Text style={[styles.metaLabel, { color: palette.muted }]}>Goal &amp; Targets</Text>
          <Text style={[styles.metaVal, { color: palette.coin }]}>
            {GOAL_PRESETS[goal].name} · {targets.kcal} kcal ›
          </Text>
        </Pressable>
        <Pressable onPress={() => router.push('/help')} style={[styles.metaRow, { borderTopWidth: 1.5, borderTopColor: palette.border }]}>
          <Text style={[styles.metaLabel, { color: palette.muted }]}>Help &amp; Privacy</Text>
          <Text style={[styles.metaVal, { color: palette.dusk }]}>Open ›</Text>
        </Pressable>
      </ScreenCard>

      <GameButton label="Save Profile" tone="grass" onPress={() => showToast('Profile saved locally')} />
      <GameButton label="Export My Data" tone="neutral" onPress={handleExport} />
      <GameButton label="Sign Out" tone="neutral" onPress={handleConfirmSignOut} />
      <GameButton label="Delete Account Data" tone="neutral" onPress={handleDeleteAccount} />

      <ScreenSub center>
        ATEHON tracks fitness estimates for personal wellness only and does not provide medical advice.
      </ScreenSub>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  toggleLabel: {
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    borderWidth: 2,
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
  },
  row3: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 46,
  },
  metaLabel: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodySemi,
  },
  metaVal: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
});
