import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PixelLoader, ScalePressable } from '@/components/motion-ui';
import { Waveform } from '@/components/journey-ui';
import { JourneyFonts, PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import {
  playWavBase64,
  SARVAM_LANGUAGES,
  sarvamAi,
  stopAudioPlayback,
  unlockAudioPlayback,
} from '@/services/sarvam-ai';

type VoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking';

function classifyError(raw: string): { kind: 'mic' | 'no_speech' | 'network' | 'other'; message: string } {
  const lower = raw.toLowerCase();
  if (lower.includes('denied') || lower.includes('permission') || lower.includes('blocked')) {
    return {
      kind: 'mic',
      message: 'Microphone access denied. Allow mic permission in browser or device settings.',
    };
  }
  if (lower.includes('no speech') || lower.includes('no audio') || lower.includes('empty')) {
    return {
      kind: 'no_speech',
      message: 'No speech detected. Speak clearly closer to the mic or pick another input.',
    };
  }
  if (lower.includes('cannot reach') || lower.includes('network') || lower.includes('unreachable')) {
    return {
      kind: 'network',
      message: 'Network error — could not reach the voice server. Check connection and retry.',
    };
  }
  return { kind: 'other', message: raw };
}

export default function VoiceCoachScreen() {
  const { palette } = useTheme();
  const { coachSnapshot, appLanguage, setAppLanguage, exercises, addSet, addExercise } =
    useJourney();
  const {
    isRecording,
    levels,
    durationSec,
    error: micError,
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
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [micModalOpen, setMicModalOpen] = useState(false);

  const [thinking, setThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [replyText, setReplyText] = useState(
    'Ask about your workouts, macros, steps, or diet plan.',
  );
  const [transcript, setTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cachedAudio, setCachedAudio] = useState<{
    text: string;
    lang: string;
    audioBase64: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      stopAudioPlayback();
    };
  }, []);

  const currentLang =
    SARVAM_LANGUAGES.find((l) => l.code === appLanguage) ?? SARVAM_LANGUAGES[0];

  const phase: VoicePhase = isRecording
    ? 'listening'
    : thinking
      ? 'thinking'
      : isSpeaking
        ? 'speaking'
        : 'idle';

  const statusLine =
    phase === 'listening'
      ? `Listening · ${durationSec}s`
      : phase === 'thinking'
        ? 'Thinking'
        : phase === 'speaking'
          ? 'Speaking'
          : 'Tap to speak';

  const showSilenceHint =
    isRecording && (micMuted || (durationSec >= 2 && peakLevel < 5));

  const showError = (raw: string) => {
    setErrorMsg(classifyError(raw).message);
  };

  const handleStopSpeaking = () => {
    stopAudioPlayback();
    setIsSpeaking(false);
  };

  const handleSelectMic = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    setMicModalOpen(false);
    setErrorMsg(null);
    if (isRecording && !thinking) {
      await cancelRecording();
      const ok = await startRecording(deviceId);
      if (!ok) {
        showError('Microphone access denied or unavailable.');
      }
    }
  };

  const playReply = async (text: string) => {
    setIsSpeaking(true);
    const tts = await sarvamAi.speakText(text, appLanguage, () => {
      setIsSpeaking(false);
    });
    if (tts.audioBase64) {
      setCachedAudio({ text, lang: appLanguage, audioBase64: tts.audioBase64 });
    }
    if (!tts.spoke) {
      setIsSpeaking(false);
      if (tts.error) showError(tts.error);
    }
  };

  const handleOrbPress = async () => {
    // Tapping while speaking stops audio immediately.
    if (isSpeaking) {
      handleStopSpeaking();
      return;
    }
    if (thinking) return;

    unlockAudioPlayback();
    setErrorMsg(null);

    if (isRecording) {
      setThinking(true);
      try {
        const uri = await stopRecording();
        if (!uri) {
          showError('No audio captured.');
          return;
        }

        if (mode === 'workout') {
          const dict = await sarvamAi.dictateWorkout(uri, appLanguage);
          if (dict.error) {
            showError(dict.error);
            return;
          }
          const heard = dict.text || dict.transcript;
          if (!heard) {
            showError('No speech detected.');
            return;
          }
          setTranscript(heard);
          if (dict.sets.length === 0) {
            const msg = 'No workout set detected. Say exercise, weight, and reps.';
            setReplyText(msg);
            setThinking(false);
            await playReply(msg);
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
          const summary = `Logged ${dict.sets
            .map((s) => `${s.exercise} ${s.weightKg ?? 0} kg for ${s.reps} reps`)
            .join(', ')}.`;
          setReplyText(summary);
          setThinking(false);
          await playReply(summary);
          return;
        }

        const stt = await sarvamAi.transcribeAudio(uri, appLanguage);
        if (stt.provider === 'error') {
          showError(stt.error ?? 'Network error while transcribing.');
          return;
        }
        if (!stt.transcript) {
          showError('No speech detected.');
          return;
        }
        setTranscript(stt.transcript);

        const res = await sarvamAi.chatWithCoach(stt.transcript, coachSnapshot, appLanguage);
        setReplyText(res.reply);
        if (res.toolLabel.includes('unreachable')) {
          showError(res.reply);
          return;
        }
        setThinking(false);
        await playReply(res.reply);
      } finally {
        setThinking(false);
      }
    } else {
      const ok = await startRecording(selectedMicId);
      if (!ok) {
        // micError from useLiveAudio will also be shown below via displayError
      }
    }
  };

  const handleReplay = async () => {
    if (thinking) return;
    if (isSpeaking) {
      handleStopSpeaking();
      return;
    }
    unlockAudioPlayback();
    setErrorMsg(null);
    if (
      cachedAudio &&
      cachedAudio.text === replyText &&
      cachedAudio.lang === appLanguage
    ) {
      setIsSpeaking(true);
      try {
        await playWavBase64(cachedAudio.audioBase64, () => {
          setIsSpeaking(false);
        });
        return;
      } catch {
        setIsSpeaking(false);
      }
    }
    setThinking(true);
    try {
      await playReply(replyText);
    } finally {
      setThinking(false);
    }
  };

  const handleRetry = () => {
    setErrorMsg(null);
    if (!isRecording && !thinking) {
      void handleOrbPress();
    }
  };

  const displayError = errorMsg || (micError ? classifyError(micError).message : null);

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.inner}>
        {/* 1. Language selector ("English ▾") + mic-settings icon */}
        <View style={styles.topControls}>
          <Pressable
            onPress={() => setLangModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Select language"
            style={({ pressed }) => [
              styles.langBtn,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.langBtnText, { color: palette.textPrimary }]}>
              {currentLang.label} ▾
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMicModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Microphone settings"
            style={({ pressed }) => [
              styles.micSettingsBtn,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && styles.pressed,
            ]}>
            <AppIcon name="sliders" size={18} color={palette.textPrimary} />
          </Pressable>
        </View>

        {/* 2. Mode switch: Coach Chat | Hands-Free Logger */}
        <View
          style={[
            styles.modeWrap,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}>
          <Pressable
            onPress={() => {
              if (!isRecording && !thinking) setMode('coach');
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'coach' }}
            style={[
              styles.modeBtn,
              mode === 'coach' && { backgroundColor: palette.accent },
            ]}>
            <Text
              style={[
                styles.modeBtnText,
                { color: mode === 'coach' ? palette.onAccent : palette.textSecondary },
              ]}>
              Coach Chat
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!isRecording && !thinking) setMode('workout');
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'workout' }}
            style={[
              styles.modeBtn,
              mode === 'workout' && { backgroundColor: palette.accent },
            ]}>
            <Text
              style={[
                styles.modeBtnText,
                { color: mode === 'workout' ? palette.onAccent : palette.textSecondary },
              ]}>
              Hands-Free Logger
            </Text>
          </Pressable>
        </View>

        {/* 3. Orb (~160px) with mic icon / live waveform + status line */}
        <View style={styles.orbSection}>
          <ScalePressable
            onPress={() => void handleOrbPress()}
            disabled={thinking}
            accessibilityLabel={statusLine}
            style={[
              styles.orb,
              {
                backgroundColor: palette.card,
                borderColor:
                  phase === 'listening' || phase === 'speaking'
                    ? palette.accent
                    : palette.borderStrong,
              },
            ]}>
            {phase === 'listening' ? (
              <Waveform heights={levels} color={palette.accent} height={44} />
            ) : phase === 'thinking' ? (
              <PixelLoader size={7} label="Thinking" />
            ) : phase === 'speaking' ? (
              <AppIcon name="volume" size={34} color={palette.accent} />
            ) : (
              <AppIcon name="mic" size={34} color={palette.textPrimary} />
            )}
          </ScalePressable>

          <Text
            style={[
              styles.statusLine,
              {
                color:
                  phase === 'listening' || phase === 'speaking'
                    ? palette.accent
                    : palette.textPrimary,
              },
            ]}>
            {statusLine}
          </Text>
          {showSilenceHint ? (
            <Text style={[styles.hintLine, { color: palette.textSecondary }]}>
              {micMuted
                ? 'Mic muted by system — tap sliders icon above'
                : 'Silence detected — tap sliders icon to switch mic'}
            </Text>
          ) : null}
        </View>

        {/* Clear inline error + Retry */}
        {displayError ? (
          <View
            style={[
              styles.errorBox,
              { backgroundColor: palette.card, borderColor: palette.accent },
            ]}
            accessibilityRole="alert">
            <Text
              style={[styles.errorText, { color: palette.textPrimary }]}
              numberOfLines={2}>
              {displayError}
            </Text>
            <Pressable
              onPress={handleRetry}
              accessibilityRole="button"
              accessibilityLabel="Retry"
              style={[styles.retryBtn, { backgroundColor: palette.accent }]}>
              <Text style={[styles.retryText, { color: palette.onAccent }]}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* 4. Reply card with transcript, reply, and speaker icon (scrolls inside) */}
        <View
          style={[
            styles.replyCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}>
          <View style={styles.replyHeader}>
            <Text style={[styles.replyKicker, { color: palette.textSecondary }]}>
              REPLY
            </Text>
            <Pressable
              onPress={() => void handleReplay()}
              disabled={thinking}
              accessibilityRole="button"
              accessibilityLabel={isSpeaking ? 'Stop audio' : 'Replay reply'}
              style={({ pressed }) => [
                styles.speakerBtn,
                {
                  backgroundColor: isSpeaking ? palette.accent : palette.background,
                  borderColor: isSpeaking ? palette.accent : palette.border,
                },
                pressed && styles.pressed,
              ]}>
              <AppIcon
                name="volume"
                size={16}
                color={isSpeaking ? palette.onAccent : palette.textPrimary}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.replyScroll}
            contentContainerStyle={styles.replyScrollContent}
            showsVerticalScrollIndicator={false}>
            {transcript ? (
              <View style={[styles.transcriptBlock, { borderBottomColor: palette.border }]}>
                <Text style={[styles.transcriptLabel, { color: palette.textSecondary }]}>
                  YOU
                </Text>
                <Text style={[styles.transcriptText, { color: palette.textSecondary }]}>
                  “{transcript}”
                </Text>
              </View>
            ) : null}
            <Text style={[styles.replyText, { color: palette.textPrimary }]}>
              {replyText}
            </Text>
          </ScrollView>
        </View>
      </View>

      {/* Language Picker Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setLangModalOpen(false)}>
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
              Language
            </Text>
            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {SARVAM_LANGUAGES.map((l, idx) => {
                const active = appLanguage === l.code;
                return (
                  <Pressable
                    key={l.code}
                    onPress={() => {
                      setAppLanguage(l.code);
                      setLangModalOpen(false);
                    }}
                    style={[
                      styles.modalRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}>
                    <Text
                      style={[
                        styles.modalRowText,
                        { color: active ? palette.accent : palette.textPrimary },
                      ]}>
                      {l.short} · {l.label}
                    </Text>
                    {active ? (
                      <Text style={{ color: palette.accent, fontSize: 13 }}>✓</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Microphone Device List Modal */}
      <Modal
        visible={micModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMicModalOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setMicModalOpen(false)}>
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
              Microphone
            </Text>
            {audioDevices.length === 0 ? (
              <Text style={[styles.modalEmpty, { color: palette.textSecondary }]}>
                Tap the orb once to grant mic access and list available devices.
              </Text>
            ) : (
              audioDevices.map((d, idx) => {
                const active =
                  selectedMicId === d.id || (!selectedMicId && activeMicLabel === d.label);
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => void handleSelectMic(d.id)}
                    style={[
                      styles.modalRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}>
                    <Text
                      style={[
                        styles.modalRowText,
                        { color: active ? palette.accent : palette.textPrimary, flex: 1 },
                      ]}
                      numberOfLines={1}>
                      {d.label}
                    </Text>
                    {active ? (
                      <Text style={{ color: palette.accent, fontSize: 13 }}>✓</Text>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  inner: {
    flex: 1,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Space.md,
    paddingTop: Space.sm + 4,
    paddingBottom: Space.md,
    gap: 12,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  langBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  langBtnText: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodyBold,
  },
  micSettingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeWrap: {
    flexDirection: 'row',
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeBtnText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
  orbSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  orb: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  statusLine: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodyBold,
    letterSpacing: 0.2,
  },
  hintLine: {
    fontSize: 11,
    fontFamily: PixelFonts.body,
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: PixelFonts.bodySemi,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  retryText: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodyBold,
  },
  replyCard: {
    flex: 1,
    minHeight: 120,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    padding: Space.md,
    gap: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyKicker: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.5,
  },
  speakerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyScroll: {
    flex: 1,
  },
  replyScrollContent: {
    gap: 10,
    paddingBottom: 4,
  },
  transcriptBlock: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 2,
  },
  transcriptLabel: {
    fontSize: 8,
    fontFamily: PixelFonts.pixel,
  },
  transcriptText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontStyle: 'italic',
    fontFamily: JourneyFonts.sans,
  },
  replyText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: PixelFonts.bodySemi,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Space.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    maxHeight: '70%',
    borderRadius: Radii.card,
    borderWidth: 2,
    padding: Space.md,
    gap: Space.xs,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: PixelFonts.displayBold,
    marginBottom: 4,
  },
  modalScroll: {
    maxHeight: 320,
  },
  modalRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  modalRowText: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodySemi,
  },
  modalEmpty: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: PixelFonts.body,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.78,
  },
});
