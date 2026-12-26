import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { sarvamAi } from '@/services/sarvam-ai';

export default function VoiceCoachScreen() {
  const router = useRouter();
  const { coachSnapshot } = useJourney();
  const { isRecording, levels, durationSec, error, startRecording, stopRecording } = useLiveAudio(16);

  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [replyText, setReplyText] = useState(
    'Tap the glowing orb and ask about your workouts, macros, steps, or diet plan.',
  );
  const [transcript, setTranscript] = useState('');
  const [statusLabel, setStatusLabel] = useState('Bulbul ready');

  const handleOrbPress = async () => {
    if (isRecording) {
      setStatusLabel('Thinking...');
      const uri = await stopRecording();
      const stt = await sarvamAi.transcribeAudio(uri, lang);
      setTranscript(stt.transcript);
      const res = await sarvamAi.chatWithCoach(stt.transcript, coachSnapshot);
      setReplyText(res.reply);
      setStatusLabel('Speaking reply...');
      await sarvamAi.speakText(res.reply, lang);
      setStatusLabel(stt.provider === 'sarvam-backend' ? 'Saaras + Bulbul live' : 'Ready · tap orb');
    } else {
      const ok = await startRecording();
      if (ok) setStatusLabel('Listening live...');
    }
  };

  return (
    <JourneyShell stepNumber="15">
      <ScreenTopRow left={isRecording ? `LIVE · ${durationSec}s` : 'Voice coach'} right={statusLabel} />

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
          label="English"
          active={lang === 'en-IN'}
          color={JourneyColors.emerald}
          onPress={() => setLang('en-IN')}
        />
        <ScreenChip
          label="Hindi"
          active={lang === 'hi-IN'}
          color={JourneyColors.cyan}
          onPress={() => setLang('hi-IN')}
        />
        <ScreenChip
          label="Replay Voice"
          onPress={() => sarvamAi.speakText(replyText, lang)}
        />
      </View>

      <ScreenSub center>
        {isRecording
          ? 'Tap the orb again when you finish speaking.'
          : 'Powered by real device mic waves · Sarvam Saaras + Bulbul hooks.'}
      </ScreenSub>

      <View style={styles.spacer} />
      <JourneyButton label="Back to Sign In" variant="ghost" onPress={() => router.replace('/')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  orbWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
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
