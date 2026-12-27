import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelLoader, ScalePressable } from '@/components/motion-ui';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTopRow,
  Waveform,
} from '@/components/journey-ui';
import { JourneyFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import {
  playWavBase64,
  SARVAM_LANGUAGES,
  sarvamAi,
  unlockAudioPlayback,
} from '@/services/sarvam-ai';

export default function VoiceCoachScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { coachSnapshot, appLanguage, setAppLanguage, exercises, addSet, addExercise } =
    useJourney();
  const {
    isRecording,
    levels,
    durationSec,
    error,
    activeMicLabel,
    peakLevel,
    micMuted,
    audioDevices,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useLiveAudio(16);

  const [mode, setMode] = useState<'coach' | 'workout'>('coach');
  const [selectedMicId, setSelectedMicId] = useState<string | undefined>(undefined);
  const [processing, setProcessing] = useState(false);
  const [replyText, setReplyText] = useState(
    'Tap the glowing orb and ask about your workouts, macros, steps, or diet plan.',
  );
  const [transcript, setTranscript] = useState('');
  const [statusLabel, setStatusLabel] = useState('Bulbul v3 ready');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [cachedAudio, setCachedAudio] = useState<{
    text: string;
    lang: string;
    audioBase64: string;
  } | null>(null);

  const builtInMic = audioDevices.find((d) =>
    /macbook|built-in|internal/i.test(d.label),
  );
  const showSilenceHint =
    isRecording && (micMuted || (durationSec >= 2 && peakLevel < 5));

  const handleSelectMic = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    if (isRecording && !processing) {
      setStatusLabel('Switching mic...');
      await cancelRecording();
      const ok = await startRecording(deviceId);
      setStatusLabel(ok ? 'Listening live...' : 'Mic blocked / error');
    }
  };

  const handleOrbPress = async () => {
    if (processing) return;
    unlockAudioPlayback();
    setTtsError(null);
    if (isRecording) {
      setProcessing(true);
      try {
        const uri = await stopRecording();
        if (!uri) {
          setStatusLabel('Mic · empty');
          setTtsError('No audio was captured. Speak for at least 1 second and check mic access.');
          return;
        }
        if (mode === 'workout') {
          setStatusLabel('Logging set via Dictate...');
          const dict = await sarvamAi.dictateWorkout(uri, appLanguage);
          if (dict.error) {
            setStatusLabel('Dictate error');
            setTtsError(dict.error);
            return;
          }
          setTranscript(dict.text || dict.transcript);
          if (dict.sets.length === 0) {
            const msg = 'No workout set detected. Say exercise, weight, and reps.';
            setReplyText(msg);
            const tts = await sarvamAi.speakText(msg, appLanguage);
            if (tts.audioBase64) {
              setCachedAudio({ text: msg, lang: appLanguage, audioBase64: tts.audioBase64 });
            }
            if (!tts.spoke && tts.error) setTtsError(tts.error);
            setStatusLabel('Workout companion ready');
            return;
          }
          for (const s of dict.sets) {
            const weight = s.weightKg ?? 0;
            const match = exercises.find((ex) =>
              ex.name.toLowerCase().includes(s.exercise.toLowerCase()),
            );
            if (match) addSet(match.id, weight, s.reps);
            else addExercise(s.exercise, 'Chest');
          }
          const summary = `Logged ${dict.sets.map((s) => `${s.exercise} ${s.weightKg ?? 0} kg for ${s.reps} reps`).join(', ')}.`;
          setReplyText(summary);
          setStatusLabel('Confirming via Bulbul...');
          const tts = await sarvamAi.speakText(summary, appLanguage);
          if (tts.audioBase64) {
            setCachedAudio({ text: summary, lang: appLanguage, audioBase64: tts.audioBase64 });
          }
          if (!tts.spoke && tts.error) setTtsError(tts.error);
          setStatusLabel('Hands-free set logged!');
          return;
        }

        setStatusLabel('Transcribing...');
        const stt = await sarvamAi.transcribeAudio(uri, appLanguage);
        if (stt.provider === 'error' || !stt.transcript) {
          setStatusLabel('No speech detected');
          setTtsError(
            stt.error ??
              'No speech detected. Speak clearly closer to the mic or switch microphone below.',
          );
          return;
        }
        setTranscript(stt.transcript);
        setStatusLabel('Thinking...');
        const res = await sarvamAi.chatWithCoach(stt.transcript, coachSnapshot, appLanguage);
        setReplyText(res.reply);
        if (res.toolLabel.includes('unreachable')) {
          setStatusLabel('Server unreachable');
          setTtsError(res.reply);
          return;
        }
        setStatusLabel('Speaking via Bulbul...');
        const tts = await sarvamAi.speakText(res.reply, appLanguage);
        if (tts.audioBase64) {
          setCachedAudio({ text: res.reply, lang: appLanguage, audioBase64: tts.audioBase64 });
        }
        if (!tts.spoke && tts.error) setTtsError(tts.error);
        setStatusLabel(`Saaras + 105B + Bulbul · ${appLanguage.split('-')[0].toUpperCase()}`);
      } finally {
        setProcessing(false);
      }
    } else {
      setStatusLabel('Requesting mic...');
      const ok = await startRecording(selectedMicId);
      if (ok) {
        setStatusLabel(
          mode === 'workout' ? 'Listening for set (hands-free)...' : 'Listening live...',
        );
      } else {
        setStatusLabel('Mic blocked / error');
      }
    }
  };

  const handleListen = async () => {
    if (processing) return;
    unlockAudioPlayback();
    setTtsError(null);
    if (
      cachedAudio &&
      cachedAudio.text === replyText &&
      cachedAudio.lang === appLanguage
    ) {
      setStatusLabel('Playing reply...');
      try {
        await playWavBase64(cachedAudio.audioBase64);
        setStatusLabel('Bulbul v3 ready');
        return;
      } catch {
        // Fall through to re-synthesize
      }
    }
    setProcessing(true);
    setStatusLabel('Speaking via Bulbul...');
    try {
      const tts = await sarvamAi.speakText(replyText, appLanguage);
      if (tts.audioBase64) {
        setCachedAudio({ text: replyText, lang: appLanguage, audioBase64: tts.audioBase64 });
      }
      if (!tts.spoke && tts.error) setTtsError(tts.error);
      setStatusLabel('Bulbul v3 ready');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <JourneyShell stepNumber="15">
      <ScreenTopRow left={isRecording ? `LIVE · ${durationSec}s` : 'Voice coach'} right={statusLabel} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.langRow}>
        {SARVAM_LANGUAGES.map((l) => (
          <ScreenChip
            key={l.code}
            label={`${l.short} · ${l.label}`}
            active={appLanguage === l.code}
            onPress={() => setAppLanguage(l.code)}
          />
        ))}
      </ScrollView>

      <View style={styles.orbWrap}>
        <ScalePressable
          onPress={handleOrbPress}
          disabled={processing}
          accessibilityLabel={isRecording ? 'Stop voice coach' : 'Start voice coach'}
          style={[
            styles.orbOuter,
            {
              borderColor: isRecording ? palette.accent : palette.border,
              backgroundColor: palette.card,
            },
            processing ? { opacity: 0.75 } : {},
          ]}>
          <View
            style={[
              styles.orb,
              {
                backgroundColor: palette.card,
                borderColor: isRecording ? palette.accent : palette.borderStrong,
              },
            ]}>
            {processing ? (
              <PixelLoader size={7} label="Coach processing" />
            ) : (
              <Waveform
                heights={levels}
                color={isRecording ? palette.accent : palette.textSecondary}
                height={46}
              />
            )}
          </View>
        </ScalePressable>
      </View>

      {error ? <Text style={[styles.errorText, { color: palette.textPrimary }]}>{error}</Text> : null}
      {ttsError ? <Text style={[styles.errorText, { color: palette.textPrimary }]}>{ttsError}</Text> : null}
      {activeMicLabel ? (
        <Text style={[styles.micMeta, { color: palette.textSecondary }]}>
          Mic: {activeMicLabel} · Peak: {peakLevel}%
          {micMuted
            ? ' (muted by system/Bluetooth)'
            : showSilenceHint
              ? ' (silence detected — switch mic below)'
              : ''}
        </Text>
      ) : null}
      {showSilenceHint && builtInMic && selectedMicId !== builtInMic.id ? (
        <View style={styles.chips}>
          <ScreenChip
            label={`Switch to ${builtInMic.label}`}
            active
            onPress={() => handleSelectMic(builtInMic.id)}
          />
        </View>
      ) : null}
      {audioDevices.length > 1 ? (
        <View style={styles.chips}>
          {audioDevices.map((d) => (
            <ScreenChip
              key={d.id}
              label={d.label.length > 26 ? `${d.label.slice(0, 24)}…` : d.label}
              active={selectedMicId === d.id || (!selectedMicId && activeMicLabel === d.label)}
              onPress={() => handleSelectMic(d.id)}
            />
          ))}
        </View>
      ) : null}

      {transcript ? (
        <ScreenCard>
          <Text style={[styles.kicker, { color: palette.textSecondary }]}>YOU SAID</Text>
          <Text style={[styles.transcript, { color: palette.textSecondary }]}>“{transcript}”</Text>
        </ScreenCard>
      ) : null}

      <ScreenCard style={{ borderColor: palette.borderStrong, backgroundColor: palette.cardSoft }}>
        <Text style={[styles.kicker, { color: palette.textSecondary }]}>ATEHON COACH</Text>
        <Text style={[styles.reply, { color: palette.textPrimary }]}>{replyText}</Text>
      </ScreenCard>

      <View style={styles.chips}>
        <ScreenChip
          label="Coach Chat"
          active={mode === 'coach'}
          onPress={() => setMode('coach')}
        />
        <ScreenChip
          label="Hands-Free Logger"
          active={mode === 'workout'}
          onPress={() => setMode('workout')}
        />
        <ScreenChip label="Listen · Bulbul" active onPress={handleListen} />
      </View>

      <ScreenSub center>
        {isRecording
          ? 'Tap the orb again when you finish speaking.'
          : 'Real mic waves · Sarvam Saaras v4 + 105B + Bulbul v3 in 11 languages.'}
      </ScreenSub>

      <View style={styles.spacer} />
      <JourneyButton label="Back to Coach Chat" variant="ghost" onPress={() => router.back()} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  orbWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  langRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 4,
  },
  orbOuter: {
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  errorText: {
    fontSize: 12,
    textAlign: 'center',
  },
  micMeta: {
    fontSize: 11,
    textAlign: 'center',
  },
  kicker: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    fontFamily: JourneyFonts.mono,
    marginBottom: 4,
  },
  transcript: {
    fontSize: 13.5,
    lineHeight: 19,
    fontStyle: 'italic',
    fontFamily: JourneyFonts.sans,
  },
  reply: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
