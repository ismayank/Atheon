import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTopRow,
  Waveform,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { SARVAM_LANGUAGES, sarvamAi } from '@/services/sarvam-ai';

export default function VoiceCoachScreen() {
  const router = useRouter();
  const { coachSnapshot, appLanguage, setAppLanguage, exercises, addSet, addExercise } =
    useJourney();
  const { isRecording, levels, durationSec, error, startRecording, stopRecording } = useLiveAudio(16);

  const [mode, setMode] = useState<'coach' | 'workout'>('coach');
  const [replyText, setReplyText] = useState(
    'Tap the glowing orb and ask about your workouts, macros, steps, or diet plan.',
  );
  const [transcript, setTranscript] = useState('');
  const [statusLabel, setStatusLabel] = useState('Bulbul v3 ready');
  const [ttsError, setTtsError] = useState<string | null>(null);

  const handleOrbPress = async () => {
    setTtsError(null);
    if (isRecording) {
      const uri = await stopRecording();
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
          await sarvamAi.speakText(msg, appLanguage);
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
        await sarvamAi.speakText(summary, appLanguage);
        setStatusLabel('Hands-free set logged!');
        return;
      }

      setStatusLabel('Transcribing...');
      const stt = await sarvamAi.transcribeAudio(uri, appLanguage);
      if (stt.provider === 'error' || !stt.transcript) {
        setStatusLabel('No speech detected');
        if (stt.error) setTtsError(stt.error);
        return;
      }
      setTranscript(stt.transcript);
      setStatusLabel('Thinking...');
      const res = await sarvamAi.chatWithCoach(stt.transcript, coachSnapshot, appLanguage);
      setReplyText(res.reply);
      setStatusLabel('Speaking via Bulbul...');
      const tts = await sarvamAi.speakText(res.reply, appLanguage);
      if (!tts.spoke && tts.error) setTtsError(tts.error);
      setStatusLabel(`Saaras + 105B + Bulbul · ${appLanguage.split('-')[0].toUpperCase()}`);
    } else {
      const ok = await startRecording();
      if (ok) {
        setStatusLabel(
          mode === 'workout' ? 'Listening for set (hands-free)...' : 'Listening live...',
        );
      }
    }
  };

  const handleListen = async () => {
    setTtsError(null);
    setStatusLabel('Speaking via Bulbul...');
    const tts = await sarvamAi.speakText(replyText, appLanguage);
    if (!tts.spoke && tts.error) setTtsError(tts.error);
    setStatusLabel('Bulbul v3 ready');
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
            color={JourneyColors.emerald}
            onPress={() => setAppLanguage(l.code)}
          />
        ))}
      </ScrollView>

      <View style={styles.orbWrap}>
        <Pressable
          onPress={handleOrbPress}
          style={({ pressed }) => [
            styles.orbOuter,
            isRecording && styles.orbOuterActive,
            pressed && styles.pressed,
          ]}>
          <View style={[styles.orb, isRecording && styles.orbActive]}>
            <Waveform
              heights={levels}
              color={isRecording ? JourneyColors.coral : JourneyColors.emerald}
              height={46}
            />
          </View>
        </Pressable>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {ttsError ? <Text style={styles.errorText}>{ttsError}</Text> : null}

      {transcript ? (
        <ScreenCard>
          <Text style={styles.kicker}>YOU SAID</Text>
          <Text style={styles.transcript}>“{transcript}”</Text>
        </ScreenCard>
      ) : null}

      <ScreenCard style={styles.replyCard}>
        <Text style={styles.kicker}>ATEHON COACH</Text>
        <Text style={styles.reply}>{replyText}</Text>
      </ScreenCard>

      <View style={styles.chips}>
        <ScreenChip
          label="Coach Chat"
          active={mode === 'coach'}
          color={JourneyColors.emerald}
          onPress={() => setMode('coach')}
        />
        <ScreenChip
          label="Hands-Free Logger"
          active={mode === 'workout'}
          color={JourneyColors.cyan}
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
    borderColor: JourneyColors.emeraldBorder,
    backgroundColor: 'rgba(34,229,139,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbOuterActive: {
    borderColor: 'rgba(255,90,95,0.55)',
    backgroundColor: 'rgba(255,90,95,0.08)',
  },
  orb: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: JourneyColors.card,
    borderWidth: 1,
    borderColor: JourneyColors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  orbActive: {
    backgroundColor: '#1A1113',
  },
  errorText: {
    fontSize: 12,
    color: JourneyColors.coral,
    textAlign: 'center',
  },
  kicker: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: JourneyColors.emerald,
    fontFamily: JourneyFonts.mono,
    marginBottom: 4,
  },
  transcript: {
    fontSize: 13.5,
    lineHeight: 19,
    color: JourneyColors.textMuted,
    fontStyle: 'italic',
    fontFamily: JourneyFonts.sans,
  },
  replyCard: {
    borderColor: JourneyColors.emeraldBorder,
    backgroundColor: JourneyColors.emeraldSoft,
  },
  reply: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    color: JourneyColors.text,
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
  pressed: {
    opacity: 0.82,
  },
});
