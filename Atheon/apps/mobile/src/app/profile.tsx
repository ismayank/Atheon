import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { BrandMark } from '@/components/brand-mark';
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
import { useAccount } from '@/context/account-context';
import { useApiResource } from '@/hooks/use-api-resource';
import { GoogleLinkButton } from '@/components/google-link-button';

type Profile = {
  user: { displayName: string | null; email: string };
  profile: { dateOfBirth: string | null; heightCm: number | null; gender: string | null; activityLevel: string | null } | null;
};

function ProfileEditor({ initial, onSaved }: { initial: Profile; onSaved: () => void }) {
  const { palette } = useTheme();
  const { request } = useAccount();
  const [name, setName] = useState(initial.user.displayName ?? '');
  const [birth, setBirth] = useState(initial.profile?.dateOfBirth ?? '');
  const [height, setHeight] = useState(initial.profile?.heightCm?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    setError('');
    if (height && (!Number.isFinite(Number(height)) || Number(height) < 1 || Number(height) > 300)) {
      setError('Height must be between 1 and 300 cm.'); return;
    }
    if (!height && initial.profile?.heightCm != null) { setError('Enter a height to replace your saved measurement.'); return; }
    setBusy(true);
    try {
      await request('/profile', { method: 'PUT', body: JSON.stringify({
        displayName: name.trim(), dateOfBirth: birth.trim() || null, ...(height && {heightCm: Number(height)}),
      }) });
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save profile.'); }
    finally { setBusy(false); }
  }
  const style = [styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.cardSoft }];
  return <ScreenCard style={{gap:10}}>
    <ScreenLabel>Personal details</ScreenLabel>
    <ScreenSub>Display name</ScreenSub>
    <TextInput accessibilityLabel="Display name" style={style} value={name} maxLength={100} onChangeText={setName} />
    <ScreenSub>Date of birth (YYYY-MM-DD)</ScreenSub>
    <TextInput accessibilityLabel="Date of birth" style={style} placeholder="YYYY-MM-DD" value={birth} onChangeText={setBirth} />
    <ScreenSub>Height in cm</ScreenSub>
    <TextInput accessibilityLabel="Height in cm" style={style} keyboardType="decimal-pad" value={height} onChangeText={setHeight} />
    {error ? <Text accessibilityRole="alert" style={{color:palette.text}}>{error}</Text> : null}
    {busy ? <ActivityIndicator accessibilityLabel="Saving profile" /> : <GameButton label="Save profile" onPress={save} />}
  </ScreenCard>;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { palette, mode, setMode, hapticsEnabled, setHapticsEnabled, soundEnabled, setSoundEnabled } =
    useTheme();
  const { authUser, goal, targets, logout, healthConnect, micEnabled } =
    useJourney();
  const { showToast, resetRewards } = useRewards();

  const { logoutAll, request } = useAccount();
  const { result, retry } = useApiResource<Profile>('/profile');
  const handleExport = async () => {
    try {
      const report = await request('/analytics/weekly');
      const text = JSON.stringify(report, null, 2);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'atheon-weekly-summary.json'; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else { await Share.share({ message: text, title: 'Weekly fitness summary' }); }
    } catch (e) { showToast(e instanceof Error ? e.message : 'Unable to export summary.'); }
  };

  const handleConfirmSignOut = () => {
    const run = async () => {
      await logout();
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      'Sign out?',
      'This removes your local session and requests server sign-out.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: run },
      ],
    );
  };

  const handleDeleteAccount = () => {
    const run = async () => {
      if (authUser) await Promise.all(['waterL', 'steps', 'sleepHours', 'loggedMeals', 'rewards']
        .map(key => offlineStorage.removeItem(`${authUser.id}:${key}`)));
      resetRewards();
      await logout();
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
        <BrandMark variant="emblem" width={48} />
        <View style={{ flex: 1 }}>
          <ScreenTitle>{('data' in result && result.data.user.displayName) || 'Atheon Athlete'}</ScreenTitle>
          <ScreenSub>{authUser?.email}</ScreenSub>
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
            trackColor={{ false: palette.cardSoft, true: palette.grass }}
            thumbColor="#FFFFFF"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: palette.text }]}>Sound effects</Text>
          <Switch
            value={soundEnabled}
            onValueChange={setSoundEnabled}
            trackColor={{ false: palette.cardSoft, true: palette.coin }}
            thumbColor="#FFFFFF"
          />
        </View>
      </ScreenCard>

      {'loading' in result ? <ActivityIndicator accessibilityLabel="Loading profile" /> :
        'error' in result ? <ScreenCard><ScreenSub>{result.error}</ScreenSub><GameButton label="Retry profile" onPress={retry} /></ScreenCard> :
        <ProfileEditor initial={result.data} onSaved={() => { showToast('Profile saved'); retry(); }} />}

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

      <GameButton label="Export weekly summary" tone="sky" onPress={handleExport} />
      <GoogleLinkButton />
      <GameButton label="Sign Out" tone="neutral" onPress={handleConfirmSignOut} />
      <GameButton label="Sign out on all devices" tone="neutral" onPress={() => { void logoutAll().catch(e => showToast(e instanceof Error ? e.message : 'Sign-out failed.')); }} />
      <GameButton label="Clear local data and sign out" tone="berry" onPress={handleDeleteAccount} />

      <ScreenSub center>
        Atheon tracks fitness estimates for personal wellness only and does not provide medical advice.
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
