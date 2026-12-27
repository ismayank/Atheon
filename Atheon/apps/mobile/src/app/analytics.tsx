import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  KeyValueRow,
  MacroRow,
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenSub,
  ScreenTopRow,
  StatHero,
  VerticalBars,
} from '@/components/journey-ui';
import { JourneyFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { WEEKLY_VOLUME_HISTORY } from '@/data/mock-data';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { playWavBase64, sarvamAi } from '@/services/sarvam-ai';

export default function WeeklyAnalyticsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    todayVolumeKg,
    totalWeeklyVolumeKg,
    sessionsCount,
    muscleSplit,
    overloadAccepted,
    appLanguage,
  } = useJourney();
  const { isRecording, durationSec, startRecording, stopRecording } = useLiveAudio(10);

  const [consent, setConsent] = useState(false);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [pepTalk, setPepTalk] = useState('');
  const [pepStatus, setPepStatus] = useState<string | null>(null);
  const [pepAudio, setPepAudio] = useState<string | null>(null);

  const handleRecordAndClone = async () => {
    if (!consent) {
      setPepStatus('Please tick the voice cloning consent box first.');
      return;
    }
    if (isRecording) {
      setPepStatus('Generating pep talk in your voice...');
      const uri = await stopRecording();
      const res = await sarvamAi.generateVoiceClonePepTalk({
        consent: true,
        refAudioUri: voiceId ? null : uri,
        voiceId: voiceId ?? undefined,
        summaryText: `${sessionsCount} sessions, ${totalWeeklyVolumeKg} kg lifted this week.`,
        language: appLanguage,
      });
      if (res.error) {
        setPepStatus(res.error);
        return;
      }
      if (res.voiceId) setVoiceId(res.voiceId);
      if (res.pepTalk) setPepTalk(res.pepTalk);
      if (res.audioBase64) {
        setPepAudio(res.audioBase64);
        await playWavBase64(res.audioBase64);
      }
      setPepStatus('Pep talk ready in your cloned voice!');
    } else {
      const ok = await startRecording();
      if (ok) setPepStatus('Recording voice sample (speak 5-10 seconds)...');
    }
  };

  const handleDeleteVoice = async () => {
    if (!voiceId) return;
    setPepStatus('Deleting cloned voice...');
    const res = await sarvamAi.deleteClonedVoice(voiceId);
    if (res.deleted) {
      setVoiceId(null);
      setPepAudio(null);
      setPepStatus('Cloned voice permanently deleted.');
    } else {
      setPepStatus(res.error ?? 'Delete failed.');
    }
  };

  const maxVol = Math.max(todayVolumeKg, ...WEEKLY_VOLUME_HISTORY.map((d) => d.kg), 1);
  const bars = [
    ...WEEKLY_VOLUME_HISTORY.map((d) => ({
      label: d.day,
      pct: Math.round((d.kg / maxVol) * 100),
    })),
    { label: 'S', pct: Math.round((todayVolumeKg / maxVol) * 100), hi: true },
  ];

  return (
    <JourneyShell stepNumber="08">
      <ScreenTopRow
        left="This week"
        right="Live strain"
        icon={<PixelIcon name="completed" size={13} color={palette.metrics.completed} />}
      />
      <StatHero
        value={totalWeeklyVolumeKg.toLocaleString('en-IN')}
        unit="kg lifted"
        color={palette.textPrimary}
      />
      <ScreenSub>
        Today&apos;s Push Day contributed {todayVolumeKg.toLocaleString('en-IN')} kg live.
      </ScreenSub>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Volume by day</ScreenLabel>
        <VerticalBars bars={bars} height={96} activeColor={palette.metrics.workout} />
      </ScreenCard>

      <ScreenCard>
        <KeyValueRow label="Sessions" value={String(sessionsCount)} first />
        <KeyValueRow label="Personal records" value={overloadAccepted ? '4' : '3'} accent={palette.textPrimary} />
        <KeyValueRow label="Today volume" value={`${todayVolumeKg.toLocaleString('en-IN')} kg`} />
      </ScreenCard>

      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Muscle distribution</ScreenLabel>
        {muscleSplit.map((m) => (
          <MacroRow
            key={m.label}
            label={m.label}
            value={`${m.pct}%`}
            pct={m.pct}
            color={palette.metrics.workout}
          />
        ))}
      </ScreenCard>

      {/* Item 7: Content Studio / Voice Cloning — Weekly Pep Talk */}
      <ScreenCard style={{ gap: 8 }}>
        <ScreenLabel>Weekly Pep Talk (Cloned Voice · Consent Required)</ScreenLabel>
        <Pressable
          onPress={() => setConsent((c) => !c)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: palette.textPrimary, fontFamily: JourneyFonts.mono, fontSize: 12 }}>
            {consent ? '[x]' : '[ ]'} I consent to clone my voice for this pep talk.
          </Text>
        </Pressable>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <ScreenChip
            label={isRecording ? `Stop & Generate (${durationSec}s)` : 'Record Voice & Pep Talk'}
            active={consent}
            onPress={handleRecordAndClone}
          />
          {pepAudio ? (
            <ScreenChip label="Replay" onPress={() => playWavBase64(pepAudio)} />
          ) : null}
          {voiceId ? (
            <ScreenChip label="Delete Voice Clone" onPress={handleDeleteVoice} />
          ) : null}
        </View>
        {pepStatus ? (
          <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontFamily: JourneyFonts.mono }}>
            {pepStatus}
          </Text>
        ) : null}
        {pepTalk ? (
          <Text style={{ color: palette.textPrimary, fontSize: 13, lineHeight: 19, fontFamily: JourneyFonts.sans }}>
            “{pepTalk}”
          </Text>
        ) : null}
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="Log Meal by Voice" onPress={() => router.push('/voicelog')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
