import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/app-icon';
import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import {
  getHealthStatus,
  getMicrophoneStatus,
  PermissionState,
  requestHealthAccess,
  requestMicrophoneAccess,
} from '@/services/permissions';

function pillLabel(state: PermissionState) {
  switch (state) {
    case 'granted':
      return 'Connected';
    case 'denied':
      return 'Denied';
    case 'unavailable':
      return 'Native';
    default:
      return 'Allow';
  }
}

export default function PermissionsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    authUser,
    logout,
    healthConnect,
    micEnabled,
    wellnessError,
    consentError,
    onboarding,
    setHealthConnect,
    healthSummary,
    setHealthSummary,
    setMicEnabled,
  } = useJourney();

  const [healthState, setHealthState] = useState<PermissionState>('undetermined');
  const [micState, setMicState] = useState<PermissionState>('undetermined');
  const [healthMsg, setHealthMsg] = useState('');
  const [micMsg, setMicMsg] = useState('');
  const [healthBusy, setHealthBusy] = useState(false);
  const [micBusy, setMicBusy] = useState(false);

  const healthTitle = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
  const timezone = onboarding.draft.settings.timezone;

  useEffect(() => {
    let active = true;
    (async () => {
      if (!healthConnect) { setHealthState('undetermined'); return; }
      const hRes = await getHealthStatus(timezone);
      if (!active) return;

      setHealthState(hRes.state);
      if (hRes.message) setHealthMsg(hRes.message);
    })();
    return () => {
      active = false;
    };
  }, [healthConnect, timezone]);
  useEffect(() => {
    let active = true;
    void getMicrophoneStatus().then(res => {
      if (!active) return;
      setMicState(!micEnabled && res.state === 'granted' ? 'undetermined' : res.state);
      if (res.message) setMicMsg(res.message);
    });
    return () => { active = false; };
  }, [micEnabled]);

  const handleHealthPress = async () => {
    if (healthState === 'granted') {
      setHealthState('undetermined');
      setHealthConnect(false);
      setHealthMsg(
        `Disconnected ${healthTitle} in ATEHON. To revoke system access, open device Settings.`,
      );
      return;
    }

    setHealthBusy(true);
    setHealthMsg('');
    try {
      const res = await requestHealthAccess(timezone);
      setHealthState(res.state);
      setHealthConnect(res.state === 'granted');
      if (res.summary) await setHealthSummary(res.summary);
      if (res.message) setHealthMsg(res.message);
    } finally {
      setHealthBusy(false);
    }
  };

  const handleMicPress = async () => {
    if (micState === 'granted') {
      setMicState('undetermined');
      setMicEnabled(false);
      setMicMsg(
        'Microphone disabled in ATEHON. To fully revoke permission, update your browser/device Settings.',
      );
      return;
    }

    setMicBusy(true);
    setMicMsg('');
    try {
      const res = await requestMicrophoneAccess();
      setMicState(res.state);
      setMicEnabled(res.state === 'granted');
      if (res.message) setMicMsg(res.message);
    } finally {
      setMicBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  return (
    <JourneyShell stepNumber="02">
      <ScreenTopRow left="Sensors & access" right="Setup" />
      <ScreenTitle>Connect your data</ScreenTitle>
      <ScreenSub>
        Sync steps, calories, and sleep from {healthTitle}. Enable the microphone for live voice logging and Sarvam AI coaching.
      </ScreenSub>

      {authUser ? (
        <ScreenCard style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={styles.sessionText}>
            <Text style={[styles.sessionLabel, { color: palette.textSecondary }]}>ACTIVE ACCOUNT</Text>
            <Text style={[styles.sessionEmail, { color: palette.textPrimary }]} numberOfLines={1}>
              {authUser.displayName
                ? `${authUser.displayName} · ${authUser.email}`
                : authUser.email}
            </Text>
          </View>
          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [
              styles.signOutBtn,
              { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.signOutText, { color: palette.textPrimary }]}>Sign out</Text>
          </Pressable>
        </ScreenCard>
      ) : null}

      <View style={styles.group}>
        <Pressable
          onPress={handleHealthPress}
          disabled={healthBusy}
          style={({ pressed }) => [
            styles.permCard,
            { backgroundColor: palette.card, borderColor: palette.border },
            pressed && styles.pressed,
          ]}>
          <View style={[styles.permIcon, { backgroundColor: palette.cardSoft }]}>
            <AppIcon name="heart" size={18} color={palette.textPrimary} />
          </View>
          <View style={styles.permText}>
            <Text style={[styles.permTitle, { color: palette.textPrimary }]}>{healthTitle}</Text>
            <Text style={[styles.permSub, { color: palette.textSecondary }]}>
              {healthSummary?.steps != null
                ? `${healthSummary.steps.toLocaleString('en-IN')} steps synced today`
                : 'Steps, active calories, sleep'}
            </Text>
          </View>
          {healthBusy ? (
            <ActivityIndicator size="small" color={palette.textPrimary} />
          ) : (
            <View
              style={[
                styles.statePill,
                {
                  backgroundColor: palette.cardSoft,
                  borderColor: healthState === 'granted' ? palette.borderStrong : palette.border,
                },
              ]}>
              <Text
                style={[
                  styles.stateText,
                  { color: healthState === 'granted' ? palette.textPrimary : palette.textSecondary },
                ]}>
                {pillLabel(healthState)}
              </Text>
            </View>
          )}
        </Pressable>
        {healthConnect && healthState === 'granted' && <JourneyButton label={healthBusy ? 'Syncing…' : 'Sync today’s readings'} onPress={async () => {
          if (healthBusy) return;
          setHealthBusy(true);
          try {
            const res = await getHealthStatus(timezone);
            if (res.summary && await setHealthSummary(res.summary)) setHealthMsg('Sync complete.');
            else setHealthMsg(res.message || 'No readings were synced.');
          } finally { setHealthBusy(false); }
        }} />}
        {wellnessError || healthMsg ? <Text style={[styles.noteText, { color: palette.textSecondary }]}>{wellnessError || healthMsg}</Text> : null}
      </View>

      <View style={styles.group}>
        <Pressable
          onPress={handleMicPress}
          disabled={micBusy}
          style={({ pressed }) => [
            styles.permCard,
            { backgroundColor: palette.card, borderColor: palette.border },
            pressed && styles.pressed,
          ]}>
          <View style={[styles.permIcon, { backgroundColor: palette.cardSoft }]}>
            <AppIcon name="mic" size={18} color={palette.textPrimary} />
          </View>
          <View style={styles.permText}>
            <Text style={[styles.permTitle, { color: palette.textPrimary }]}>Microphone</Text>
            <Text style={[styles.permSub, { color: palette.textSecondary }]}>Live audio waves · Saaras STT · Bulbul TTS</Text>
          </View>
          {micBusy ? (
            <ActivityIndicator size="small" color={palette.textPrimary} />
          ) : (
            <View
              style={[
                styles.statePill,
                {
                  backgroundColor: palette.cardSoft,
                  borderColor: micState === 'granted' ? palette.borderStrong : palette.border,
                },
              ]}>
              <Text
                style={[
                  styles.stateText,
                  { color: micState === 'granted' ? palette.textPrimary : palette.textSecondary },
                ]}>
                {pillLabel(micState)}
              </Text>
            </View>
          )}
        </Pressable>
        {micMsg ? <Text style={[styles.noteText, { color: palette.textSecondary }]}>{micMsg}</Text> : null}
      </View>

      <View style={styles.chips}>
        {consentError ? <Text accessibilityRole="alert" style={{ color: palette.textPrimary }}>{consentError}</Text> : null}
        <ScreenChip label="Saaras STT" active />
        <ScreenChip label="Bulbul TTS" active />
      </View>

      <View style={styles.spacer} />
      <JourneyButton label="Continue to Goal" onPress={() => router.push('/goal')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  sessionText: {
    flex: 1,
    minWidth: 0,
  },
  sessionLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    fontFamily: JourneyFonts.mono,
  },
  sessionEmail: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  signOutBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
  },
  signOutText: {
    fontSize: 11.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  group: {
    gap: 5,
  },
  permCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
  },
  permIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permText: {
    flex: 1,
  },
  permTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: JourneyFonts.sans,
  },
  permSub: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
  },
  stateText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  noteText: {
    fontSize: 11.5,
    lineHeight: 16,
    paddingHorizontal: 4,
    fontFamily: JourneyFonts.sans,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  pressed: {
    opacity: 0.75,
  },
});
