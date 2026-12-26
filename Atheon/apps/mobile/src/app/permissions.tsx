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
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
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
  const {
    authUser,
    logout,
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

  useEffect(() => {
    let active = true;
    (async () => {
      const [hRes, mRes] = await Promise.all([
        getHealthStatus(),
        getMicrophoneStatus(),
      ]);
      if (!active) return;

      setHealthState(hRes.state);
      setHealthConnect(hRes.state === 'granted');
      if (hRes.summary) setHealthSummary(hRes.summary);
      if (hRes.message) setHealthMsg(hRes.message);

      setMicState(mRes.state);
      setMicEnabled(mRes.state === 'granted');
      if (mRes.message) setMicMsg(mRes.message);
    })();
    return () => {
      active = false;
    };
  }, [setHealthConnect, setHealthSummary, setMicEnabled]);

  const handleHealthPress = async () => {
    if (healthState === 'granted') {
      setHealthState('undetermined');
      setHealthConnect(false);
      setHealthSummary(null);
      setHealthMsg(
        `Disconnected ${healthTitle} in ATEHON. To revoke system access, open device Settings.`,
      );
      return;
    }

    setHealthBusy(true);
    setHealthMsg('');
    try {
      const res = await requestHealthAccess();
      setHealthState(res.state);
      setHealthConnect(res.state === 'granted');
      if (res.summary) setHealthSummary(res.summary);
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
        <ScreenCard style={styles.sessionCard}>
          <View style={styles.sessionText}>
            <Text style={styles.sessionLabel}>ACTIVE ACCOUNT</Text>
            <Text style={styles.sessionEmail} numberOfLines={1}>
              {authUser.displayName
                ? `${authUser.displayName} · ${authUser.email}`
                : authUser.email}
            </Text>
          </View>
          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </ScreenCard>
      ) : null}

      <View style={styles.group}>
        <Pressable
          onPress={handleHealthPress}
          disabled={healthBusy}
          style={({ pressed }) => [styles.permCard, pressed && styles.pressed]}>
          <View style={[styles.permIcon, { backgroundColor: JourneyColors.cyanSoft }]}>
            <AppIcon name="heart" size={18} color={JourneyColors.cyan} />
          </View>
          <View style={styles.permText}>
            <Text style={styles.permTitle}>{healthTitle}</Text>
            <Text style={styles.permSub}>
              {healthSummary?.steps != null
                ? `${healthSummary.steps.toLocaleString('en-IN')} steps synced today`
                : 'Steps, active calories, sleep'}
            </Text>
          </View>
          {healthBusy ? (
            <ActivityIndicator size="small" color={JourneyColors.cyan} />
          ) : (
            <View
              style={[
                styles.statePill,
                healthState === 'granted' && styles.stateOn,
                healthState === 'denied' && styles.stateDenied,
              ]}>
              <Text
                style={[
                  styles.stateText,
                  healthState === 'granted' && styles.stateTextOn,
                  healthState === 'denied' && styles.stateTextDenied,
                ]}>
                {pillLabel(healthState)}
              </Text>
            </View>
          )}
        </Pressable>
        {healthMsg ? <Text style={styles.noteText}>{healthMsg}</Text> : null}
      </View>

      <View style={styles.group}>
        <Pressable
          onPress={handleMicPress}
          disabled={micBusy}
          style={({ pressed }) => [styles.permCard, pressed && styles.pressed]}>
          <View style={[styles.permIcon, { backgroundColor: JourneyColors.emeraldSoft }]}>
            <AppIcon name="mic" size={18} color={JourneyColors.emerald} />
          </View>
          <View style={styles.permText}>
            <Text style={styles.permTitle}>Microphone</Text>
            <Text style={styles.permSub}>Live audio waves · Saaras STT · Bulbul TTS</Text>
          </View>
          {micBusy ? (
            <ActivityIndicator size="small" color={JourneyColors.emerald} />
          ) : (
            <View
              style={[
                styles.statePill,
                micState === 'granted' && styles.stateOn,
                micState === 'denied' && styles.stateDenied,
              ]}>
              <Text
                style={[
                  styles.stateText,
                  micState === 'granted' && styles.stateTextOn,
                  micState === 'denied' && styles.stateTextDenied,
                ]}>
                {pillLabel(micState)}
              </Text>
            </View>
          )}
        </Pressable>
        {micMsg ? <Text style={styles.noteText}>{micMsg}</Text> : null}
      </View>

      <View style={styles.chips}>
        <ScreenChip label="Saaras STT" active color={JourneyColors.emerald} />
        <ScreenChip label="Bulbul TTS" active color={JourneyColors.cyan} />
      </View>

      <View style={styles.spacer} />
      <JourneyButton label="Continue to Goal" onPress={() => router.push('/goal')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: JourneyColors.emeraldSoft,
    borderColor: JourneyColors.emeraldBorder,
  },
  sessionText: {
    flex: 1,
    minWidth: 0,
  },
  sessionLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: JourneyColors.emerald,
    fontFamily: JourneyFonts.mono,
  },
  sessionEmail: {
    fontSize: 13,
    fontWeight: '600',
    color: JourneyColors.text,
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  signOutBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.borderStrong,
  },
  signOutText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: JourneyColors.text,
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
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.border,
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
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  permSub: {
    fontSize: 12,
    color: JourneyColors.textMuted,
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.border,
  },
  stateOn: {
    backgroundColor: JourneyColors.emeraldSoft,
    borderColor: JourneyColors.emeraldBorder,
  },
  stateDenied: {
    backgroundColor: JourneyColors.coralSoft,
    borderColor: 'rgba(255,90,95,0.4)',
  },
  stateText: {
    fontSize: 11,
    fontWeight: '700',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  stateTextOn: {
    color: JourneyColors.emerald,
  },
  stateTextDenied: {
    color: JourneyColors.coral,
  },
  noteText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: JourneyColors.textSubtle,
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
