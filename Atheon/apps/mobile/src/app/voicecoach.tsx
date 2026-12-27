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
import { JourneyFonts, PixelFonts, Space } from '@/constants/journey-theme';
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

/**
 * Tiny geometric pixel studs placed inside corners of arcade boxes.
 */
function PixelStuds({ color }: { color: string }) {
  return (
    <>
      <View pointerEvents="none" style={[styles.stud, { top: 4, left: 4, backgroundColor: color }]} />
      <View pointerEvents="none" style={[styles.stud, { top: 4, right: 4, backgroundColor: color }]} />
      <View pointerEvents="none" style={[styles.stud, { bottom: 4, left: 4, backgroundColor: color }]} />
      <View pointerEvents="none" style={[styles.stud, { bottom: 4, right: 4, backgroundColor: color }]} />
    </>
  );
}

/**
 * Original 8-bit geometric brick row (decorative stage base).
 */
function PixelGroundStrip({ color, alt }: { color: string; alt: string }) {
  return (
    <View style={styles.groundStrip} pointerEvents="none">
      {Array.from({ length: 16 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.groundTile,
            { backgroundColor: i % 2 === 0 ? color : alt },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * User speaking waveform: mirrored stacked 8-bit pixel blocks radiating from center.
 */
function UserPixelWave({
  levels,
  color,
  baseColor,
}: {
  levels: number[];
  color: string;
  baseColor: string;
}) {
  const maxHalf = 4;
  return (
    <View style={styles.pxWaveBox} accessibilityLabel="User voice waveform">
      <View style={[styles.pxBaseline, { backgroundColor: baseColor }]} />
      <View style={styles.pxWaveRow}>
        {levels.slice(0, 14).map((lvl, idx) => {
          const lit = Math.max(1, Math.round((Math.min(100, Math.max(0, lvl)) / 100) * maxHalf));
          return (
            <View key={idx} style={styles.pxColMirror}>
              <View style={styles.pxHalfUp}>
                {Array.from({ length: lit }).map((_, b) => (
                  <View
                    key={`u-${b}`}
                    style={[styles.pxSq, { backgroundColor: color }]}
                  />
                ))}
              </View>
              <View style={styles.pxHalfDown}>
                {Array.from({ length: Math.max(1, lit - 1) }).map((_, b) => (
                  <View
                    key={`d-${b}`}
                    style={[
                      styles.pxSq,
                      { backgroundColor: color, opacity: 0.72 },
                    ]}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Agent speaking waveform: distinct bottom-anchored stepped chiptune equalizer
 * with floating pixel cap bricks (completely different pattern from user mic wave).
 */
function CoachChiptuneWave({
  color,
  capColor,
  reduceMotion,
}: {
  color: string;
  capColor: string;
  reduceMotion: boolean;
}) {
  const COLS = 12;
  const MAX_ROWS = 7;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => setTick((t) => t + 1), 95);
    return () => clearInterval(id);
  }, [reduceMotion]);

  return (
    <View style={styles.chipWaveBox} accessibilityLabel="Coach voice waveform">
      {Array.from({ length: COLS }).map((_, i) => {
        const raw = reduceMotion
          ? Math.abs(Math.sin(i * 0.7))
          : (Math.sin(tick * 0.85 + i * 0.9) * 0.5 + 0.5) * 0.65 +
            (Math.cos(tick * 0.45 - i * 1.1) * 0.5 + 0.5) * 0.35;
        const rows = Math.max(1, Math.min(MAX_ROWS - 1, Math.round(raw * (MAX_ROWS - 1))));
        return (
          <View key={i} style={styles.chipCol}>
            {/* Floating cap pixel brick */}
            <View
              style={[
                styles.chipCap,
                { backgroundColor: capColor },
              ]}
            />
            <View style={styles.chipSpacer} />
            {/* Solid stepped column bricks */}
            {Array.from({ length: rows }).map((__, b) => (
              <View
                key={`c-${b}`}
                style={[
                  styles.chipBrick,
                  { backgroundColor: color },
                ]}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

export default function VoiceCoachScreen() {
  const { palette, reduceMotion } = useTheme();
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
  } = useLiveAudio(14);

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
      ? `LISTENING · ${durationSec}S`
      : phase === 'thinking'
        ? 'THINKING...'
        : phase === 'speaking'
          ? 'SPEAKING · TAP TO STOP'
          : 'TAP TO SPEAK';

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

  const handleDeckPress = async () => {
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
      await startRecording(selectedMicId);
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
      void handleDeckPress();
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
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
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
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
              pressed && styles.pressed,
            ]}>
            <AppIcon name="sliders" size={18} color={palette.textPrimary} />
          </Pressable>
        </View>

        {/* 2. Mode switch: Coach Chat | Hands-Free Logger */}
        <View
          style={[
            styles.modeWrap,
            { backgroundColor: palette.card, borderColor: palette.borderStrong },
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

        {/* 3. Retro 8-bit Voice Deck (~160px) with distinct user vs coach pixel waveforms */}
        <View style={styles.deckSection}>
          <ScalePressable
            onPress={() => void handleDeckPress()}
            disabled={thinking}
            accessibilityLabel={statusLine}
            style={[
              styles.deckPad,
              {
                backgroundColor: palette.card,
                borderColor:
                  phase === 'listening' || phase === 'speaking'
                    ? palette.accent
                    : palette.borderStrong,
              },
            ]}>
            <PixelStuds
              color={
                phase === 'listening' || phase === 'speaking'
                  ? palette.accent
                  : palette.borderStrong
              }
            />

            <View style={styles.deckTagRow}>
              <Text style={[styles.deckTag, { color: palette.textSecondary }]}>
                {phase === 'listening'
                  ? 'P1 MIC'
                  : phase === 'speaking'
                    ? 'CPU OUT'
                    : phase === 'thinking'
                      ? 'WAIT'
                      : 'DECK'}
              </Text>
              <View
                style={[
                  styles.deckLed,
                  {
                    backgroundColor:
                      phase === 'listening' || phase === 'speaking'
                        ? palette.accent
                        : palette.borderStrong,
                  },
                ]}
              />
            </View>

            <View style={styles.deckCenter}>
              {phase === 'listening' ? (
                <UserPixelWave
                  levels={levels}
                  color={palette.accent}
                  baseColor={palette.borderStrong}
                />
              ) : phase === 'speaking' ? (
                <CoachChiptuneWave
                  color={palette.accent}
                  capColor={palette.textPrimary}
                  reduceMotion={reduceMotion}
                />
              ) : phase === 'thinking' ? (
                <PixelLoader size={8} label="Thinking" />
              ) : (
                <AppIcon name="mic" size={34} color={palette.textPrimary} />
              )}
            </View>

            <PixelGroundStrip
              color={
                phase === 'listening' || phase === 'speaking'
                  ? palette.accent
                  : palette.border
              }
              alt={palette.borderStrong}
            />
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
                ? 'Mic muted — tap sliders icon above'
                : 'No sound — tap sliders icon to switch mic'}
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

        {/* 4. Retro RPG-style Reply dialog box (scrolls inside) */}
        <View
          style={[
            styles.replyCard,
            { backgroundColor: palette.card, borderColor: palette.borderStrong },
          ]}>
          <PixelStuds color={palette.border} />
          <View style={[styles.replyHeader, { borderBottomColor: palette.border }]}>
            <Text style={[styles.replyKicker, { color: palette.textSecondary }]}>
              {phase === 'speaking' ? 'COACH LOG · ON AIR' : 'COACH LOG'}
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
                  borderColor: isSpeaking ? palette.accent : palette.borderStrong,
                },
                pressed && styles.pressed,
              ]}>
              <AppIcon
                name="volume"
                size={15}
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
                  P1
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
                Tap the Voice Deck once to grant mic access and list available devices.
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
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: 'center',
  },
  langBtnText: {
    fontSize: 13,
    fontFamily: PixelFonts.bodyBold,
  },
  micSettingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeWrap: {
    flexDirection: 'row',
    borderRadius: 4,
    borderWidth: 2,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeBtnText: {
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
  },
  deckSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  deckPad: {
    width: 176,
    height: 158,
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  stud: {
    position: 'absolute',
    width: 4,
    height: 4,
  },
  deckTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  deckTag: {
    fontSize: 7.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
  },
  deckLed: {
    width: 6,
    height: 6,
  },
  deckCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  groundStrip: {
    flexDirection: 'row',
    height: 6,
    width: '100%',
    gap: 1,
  },
  groundTile: {
    flex: 1,
    height: 6,
  },
  // User mirrored pixel wave
  pxWaveBox: {
    width: '100%',
    height: 62,
    justifyContent: 'center',
    position: 'relative',
  },
  pxBaseline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    top: '50%',
  },
  pxWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
  },
  pxColMirror: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 8,
    gap: 4,
  },
  pxHalfUp: {
    height: 26,
    flexDirection: 'column-reverse',
    alignItems: 'center',
    gap: 2,
  },
  pxHalfDown: {
    height: 26,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  pxSq: {
    width: 5,
    height: 5,
  },
  // Agent chiptune stepped equalizer wave
  chipWaveBox: {
    width: '100%',
    height: 62,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  chipCol: {
    width: 9,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  chipCap: {
    width: 8,
    height: 4,
  },
  chipSpacer: {
    height: 2,
  },
  chipBrick: {
    width: 8,
    height: 6,
  },
  statusLine: {
    fontSize: 9.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
    textAlign: 'center',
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
    borderRadius: 4,
    borderWidth: 2,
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
    borderRadius: 2,
  },
  retryText: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodyBold,
  },
  replyCard: {
    flex: 1,
    minHeight: 120,
    borderRadius: 4,
    borderWidth: 2,
    padding: Space.md,
    gap: 8,
    position: 'relative',
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  replyKicker: {
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.5,
  },
  speakerBtn: {
    width: 34,
    height: 34,
    borderRadius: 4,
    borderWidth: 2,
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
    gap: 3,
  },
  transcriptLabel: {
    fontSize: 7.5,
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
    borderRadius: 4,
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
