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
import { BrandMark } from '@/components/brand-mark';
import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii, type PixelPalette } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';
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
  const { palette } = useTheme();
  const styles = React.useMemo(() => createStyles(palette), [palette]);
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
        `Disconnected ${healthTitle} in Atheon. To revoke system access, open device Settings.`,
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
        'Microphone disabled in Atheon. To fully revoke permission, update your browser/device Settings.',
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
  };

  return (
    <JourneyShell stepNumber="02">
      <BrandMark variant="wordmark" width={120} />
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
            accessibilityRole="button"
            onPress={handleLogout}
            style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </ScreenCard>
      ) : null}

      <View style={styles.group}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: healthBusy, disabled: healthBusy }}
          onPress={handleHealthPress}
          disabled={healthBusy}
          style={({ pressed }) => [styles.permCard, pressed && styles.pressed]}>
          <View style={[styles.permIcon, { backgroundColor: palette.skySoft }]}>
            <AppIcon name="heart" size={18} color={palette.sky} />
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
            <ActivityIndicator size="small" color={palette.sky} />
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
          accessibilityRole="button"
          accessibilityState={{ busy: micBusy, disabled: micBusy }}
          onPress={handleMicPress}
          disabled={micBusy}
          style={({ pressed }) => [styles.permCard, pressed && styles.pressed]}>
          <View style={[styles.permIcon, { backgroundColor: palette.grassSoft }]}>
            <AppIcon name="mic" size={18} color={palette.grass} />
          </View>
          <View style={styles.permText}>
            <Text style={styles.permTitle}>Microphone</Text>
            <Text style={styles.permSub}>Live audio waves · Saaras STT · Bulbul TTS</Text>
          </View>
          {micBusy ? (
            <ActivityIndicator size="small" color={palette.grass} />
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
        <ScreenChip label="Saaras STT" active color={palette.grass} />
        <ScreenChip label="Bulbul TTS" active color={palette.sky} />
      </View>

      <View style={styles.spacer} />
      <JourneyButton label="Continue to Goal" onPress={() => router.push('/goal')} />
    </JourneyShell>
  );
}

const createStyles = (palette: PixelPalette) => StyleSheet.create({
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: palette.grassSoft,
    borderColor: palette.grass,
  },
  sessionText: {
    flex: 1,
    minWidth: 0,
  },
  sessionLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: palette.grass,
    fontFamily: JourneyFonts.mono,
  },
  sessionEmail: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.text,
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  signOutBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: JourneyRadii.pill,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.borderStrong,
  },
  signOutText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: palette.text,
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
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  permIcon: {
    width: 38,
    height: 38,
    borderRadius: JourneyRadii.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permText: {
    flex: 1,
  },
  permTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: palette.text,
    fontFamily: JourneyFonts.sans,
  },
  permSub: {
    fontSize: 12,
    color: palette.muted,
    marginTop: 2,
    fontFamily: JourneyFonts.sans,
  },
  statePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: JourneyRadii.pill,
    backgroundColor: palette.cardSoft,
    borderWidth: 1,
    borderColor: palette.border,
  },
  stateOn: {
    backgroundColor: palette.grassSoft,
    borderColor: palette.grass,
  },
  stateDenied: {
    backgroundColor: palette.berrySoft,
    borderColor: palette.berry,
  },
  stateText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.muted,
    fontFamily: JourneyFonts.mono,
  },
  stateTextOn: {
    color: palette.grass,
  },
  stateTextDenied: {
    color: palette.berry,
  },
  noteText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: palette.muted,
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
