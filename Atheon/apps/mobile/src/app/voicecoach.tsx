import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useVoiceReply } from '@/context/voice-reply-context';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { PixelLoader, ScalePressable } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import { JourneyFonts, PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { formatMeasure } from '@/services/display-units';
import {
  playWavBase64,
  SARVAM_LANGUAGES,
  sarvamAi,
  stopAudioPlayback,
  unlockAudioPlayback,
} from '@/services/sarvam-ai';

type VoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking';

const SPEECH_THRESHOLD = 14;
const SILENCE_SUBMIT_MS = 1600;
const BARGE_IN_THRESHOLD = 42;
const BARGE_IN_HOLD_MS = 280;

function looksLikeWorkoutSet(text: string): boolean {
  const hasNumber = /\d/.test(text);
  const hasWorkoutWord =
    /\b(reps?|sets?|kg|kilos?|kilograms?|lbs?|pounds?|bench|squat|deadlift|curl|row|press|pull[\s-]?ups?|push[\s-]?ups?|lunges?|dip|fly|lat|ohp|rdl|log|logged)\b/i.test(
      text,
    );
  return hasNumber && hasWorkoutWord;
}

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
 * User speaking waveform: mirrored stacked 8-bit pixel blocks driven by real mic input.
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
 * with floating cap pixel bricks.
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
            <View style={[styles.chipCap, { backgroundColor: capColor }]} />
            <View style={styles.chipSpacer} />
            {Array.from({ length: rows }).map((__, b) => (
              <View key={`c-${b}`} style={[styles.chipBrick, { backgroundColor: color }]} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

export default function VoiceCoachScreen() {
  const { palette, reduceMotion } = useTheme();
  const { micEnabled, appLanguage, setAppLanguage, exercises, addSet, addExercise, onboarding } =
    useJourney();
  const units = onboarding.draft.settings.unitSystem;
  const {
    isRecording,
    levels,
    durationSec,
    error: micError,
    activeMicLabel,
    peakLevel,
    liveLevel,
    micMuted,
    audioDevices,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useLiveAudio(14);

  const [selectedMicId, setSelectedMicId] = useState<string | undefined>(undefined);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [micModalOpen, setMicModalOpen] = useState(false);

  const { chat, thinking, setThinking, isSpeaking, setIsSpeaking, replyText, setReplyText,
    transcript, setTranscript, errorMsg, setErrorMsg, cachedAudio, setCachedAudio, turnIdRef } = useVoiceReply();
  const focused = useIsFocused();
  useEffect(() => { void chat.restore(); }, [chat]);
  const micFocused = useRef(false);
  useFocusEffect(useCallback(() => {
    micFocused.current = true;
    return () => {
      micFocused.current = false;
      void cancelRecording();
    };
  }, [cancelRecording]));

  const hasSpokenRef = useRef(false);
  const lastSpeechAtRef = useRef(0);
  const autoSubmittingRef = useRef(false);
  const micGrantedOnceRef = useRef(false);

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
          ? 'SPEAKING · INTERRUPT ANYTIME'
          : 'TAP TO SPEAK';

  const showSilenceHint =
    isRecording && (micMuted || (durationSec >= 2 && peakLevel < 5));

  const showError = useCallback((raw: string) => {
    setErrorMsg(classifyError(raw).message);
  }, [setErrorMsg]);

  const stopSpeakingNow = useCallback(() => {
    turnIdRef.current += 1;
    stopAudioPlayback('voice');
    setIsSpeaking(false);
  }, [setIsSpeaking, turnIdRef]);

  const playReply = useCallback(
    async (text: string, turnId: number) => {
      setIsSpeaking(true);
      const tts = await sarvamAi.speakText(text, appLanguage, () => {
        if (turnIdRef.current === turnId) setIsSpeaking(false);
      }, 'voice');
      if (turnIdRef.current !== turnId) return;
      if (tts.audioBase64) {
        setCachedAudio({ text, lang: appLanguage, audioBase64: tts.audioBase64 });
      }
      if (!tts.spoke) {
        setIsSpeaking(false);
        if (tts.error) showError(tts.error);
      }
    },
    [appLanguage, showError, setCachedAudio, setIsSpeaking, turnIdRef],
  );

  // Unified submit: automatically logs workout sets OR answers via Coach Chat!
  const submitRecording = useCallback(async () => {
    if (autoSubmittingRef.current || thinking) return;
    autoSubmittingRef.current = true;
    const myTurn = ++turnIdRef.current;
    hasSpokenRef.current = false;
    setThinking(true);
    setErrorMsg(null);

    try {
      const uri = await stopRecording();
      if (turnIdRef.current !== myTurn) return;
      if (!uri) {
        showError('No audio captured.');
        return;
      }

      const stt = await sarvamAi.transcribeAudio(uri, appLanguage);
      if (turnIdRef.current !== myTurn) return;
      if (stt.provider === 'error') {
        showError(stt.error ?? 'Network error while transcribing.');
        return;
      }
      const heard = stt.transcript.trim();
      if (!heard) {
        showError('No speech detected.');
        return;
      }
      setTranscript(heard);

      // Smart unified routing: workout set vs coach chat
      if (looksLikeWorkoutSet(heard)) {
        const parsed = await sarvamAi.parseWorkout(heard);
        if (turnIdRef.current !== myTurn) return;
        if (parsed.sets.length > 0) {
          for (const s of parsed.sets) {
            const weight = s.weightKg ?? 0;
            const match = exercises.find(
              (ex) =>
                ex.name.toLowerCase().includes(s.exercise.toLowerCase()) ||
                s.exercise.toLowerCase().includes(ex.name.toLowerCase()),
            );
            const saved = match ? await addSet(match.id, weight, s.reps, true)
              : await addExercise(s.exercise, 'Chest', { weightKg: weight, reps: s.reps, done: true });
            if (turnIdRef.current !== myTurn) return;
            if (!saved) { showError('Set not confirmed. Check your workout before retrying.'); return; }
          }
          const summary = `Logged ${parsed.sets
            .map((s) => `${s.exercise}${s.weightKg == null ? '' : ` ${formatMeasure(s.weightKg, 'weight', units)}`} for ${s.reps} reps`)
            .join(', ')}.`;
          setReplyText(summary);
          setThinking(false);
          await playReply(summary, myTurn);
          return;
        }
      }

      const reply = await chat.send(heard, appLanguage);
      if (turnIdRef.current !== myTurn) return;
      if (!reply) {
        showError(chat.snapshot().error || 'Coach is busy. Try again.');
        return;
      }
      setReplyText(reply);
      setThinking(false);
      await playReply(reply, myTurn);
    } catch (e) {
      if (turnIdRef.current === myTurn) showError(e instanceof Error ? e.message : 'Could not complete this turn.');
    } finally {
      if (turnIdRef.current === myTurn) setThinking(false);
      autoSubmittingRef.current = false;
    }
  }, [
    addExercise,
    addSet,
    appLanguage,
    chat,
    units,
    exercises,
    playReply,
    showError,
    stopRecording,
    thinking,
    turnIdRef, setReplyText, setTranscript, setThinking, setErrorMsg,
  ]);

  const startListening = useCallback(
    async (deviceId?: string) => {
      stopSpeakingNow();
      setErrorMsg(null);
      hasSpokenRef.current = false;
      lastSpeechAtRef.current = 0;
      autoSubmittingRef.current = false;
      const ok = await startRecording(deviceId ?? selectedMicId);
      if (!micFocused.current) { await cancelRecording(); return false; }
      if (ok) {
        micGrantedOnceRef.current = true;
      }
      return ok;
    },
    [selectedMicId, startRecording, stopSpeakingNow, setErrorMsg, cancelRecording],
  );

  // Auto-submit after the user speaks and pauses for 1.6s!
  useEffect(() => {
    if (!isRecording || thinking) return;
    if (liveLevel >= SPEECH_THRESHOLD) {
      hasSpokenRef.current = true;
      lastSpeechAtRef.current = Date.now();
    }
  }, [isRecording, liveLevel, thinking]);

  useEffect(() => {
    if (!isRecording || thinking) return;
    const id = setInterval(() => {
      if (
        hasSpokenRef.current &&
        !autoSubmittingRef.current &&
        Date.now() - lastSpeechAtRef.current >= SILENCE_SUBMIT_MS
      ) {
        void submitRecording();
      }
    }, 200);
    return () => clearInterval(id);
  }, [isRecording, thinking, submitRecording]);

  // Voice barge-in on web: interrupt the bot automatically if user speaks over it!
  useEffect(() => {
    if (
      !focused || !isSpeaking || !micEnabled ||
      Platform.OS !== 'web' ||
      !micGrantedOnceRef.current ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }

    let active = true;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let loudSince = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            ...(selectedMicId ? { deviceId: { exact: selectedMicId } } : {}),
          },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(analyser);
        analyser.connect(gain);
        gain.connect(ctx.destination);
        const buf = new Uint8Array(analyser.fftSize);

        intervalId = setInterval(() => {
          if (!active) return;
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (let i = 0; i < buf.length; i++) {
            const dev = Math.abs(buf[i] - 128);
            if (dev > peak) peak = dev;
          }
          const energy = Math.min(100, Math.round((peak / 48) * 100));
          if (energy >= BARGE_IN_THRESHOLD) {
            if (!loudSince) loudSince = Date.now();
            if (Date.now() - loudSince >= BARGE_IN_HOLD_MS) {
              active = false;
              void startListening(selectedMicId);
            }
          } else {
            loudSince = 0;
          }
        }, 90);
      } catch {
        // Barge-in is best-effort; tap-to-interrupt always works.
      }
    })();

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (ctx) ctx.close().catch(() => {});
    };
  }, [focused, isSpeaking, micEnabled, selectedMicId, startListening]);

  const handleSelectMic = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    setMicModalOpen(false);
    setErrorMsg(null);
    if (isRecording && !thinking) {
      await cancelRecording();
      const ok = await startListening(deviceId);
      if (!ok) showError('Microphone access denied or unavailable.');
    }
  };

  const handleDeckPress = async () => {
    unlockAudioPlayback();
    // Interrupting while speaking stops bot and immediately listens to the user!
    if (isSpeaking) {
      await startListening(selectedMicId);
      return;
    }
    if (thinking) return;

    if (isRecording) {
      await submitRecording();
    } else {
      await startListening(selectedMicId);
    }
  };

  const handleReplay = async () => {
    if (thinking) return;
    if (isSpeaking) {
      stopSpeakingNow();
      return;
    }
    unlockAudioPlayback();
    setErrorMsg(null);
    const myTurn = ++turnIdRef.current;
    if (
      cachedAudio &&
      cachedAudio.text === replyText &&
      cachedAudio.lang === appLanguage
    ) {
      setIsSpeaking(true);
      try {
        await playWavBase64(cachedAudio.audioBase64, () => {
          if (turnIdRef.current === myTurn) setIsSpeaking(false);
        }, 'voice');
        return;
      } catch {
        if (turnIdRef.current === myTurn) setIsSpeaking(false);
      }
    }
    setThinking(true);
    try {
      setThinking(false);
      await playReply(replyText, myTurn);
    } finally {
      if (turnIdRef.current === myTurn) setThinking(false);
    }
  };

  const handleRetry = () => {
    setErrorMsg(null);
    if (!isRecording && !thinking) {
      void startListening(selectedMicId);
    }
  };

  const displayError = errorMsg || (micError ? classifyError(micError).message : null);

  return (
    <View style={[styles.screen, { backgroundColor: 'transparent' }]}>
      <View style={styles.inner}>
        {/* 1. Pixelated language selector + pixelated mic-settings icon */}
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
              {currentLang.short} · {currentLang.label.toUpperCase()} ▾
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
            <PixelIcon name="sliders" size={18} color={palette.textPrimary} />
          </Pressable>
        </View>

        {/* 2. Unified Voice Deck (~176x168) — handles both Coach Q&A and workout sets */}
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
                      : 'AUTO DECK'}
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
                <PixelIcon name="mic" size={38} color={palette.textPrimary} />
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
                ? 'Mic muted — tap source icon above'
                : 'No sound — tap source icon to switch mic'}
            </Text>
          ) : phase === 'listening' ? (
            <Text style={[styles.hintLine, { color: palette.textSecondary }]}>
              Pause to send automatically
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

        {/* 3. Liquid-glass Reply dialog box (scrolls inside) */}
        <GlassSurface
          radius={Radii.card}
          intensity={24}
          blurPx={18}
          borderColor={palette.borderStrong}
          style={styles.replyGlass}
          contentStyle={styles.replyCard}>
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
                  backgroundColor: isSpeaking ? palette.accent : palette.cardSoft,
                  borderColor: isSpeaking ? palette.accent : palette.borderStrong,
                },
                pressed && styles.pressed,
              ]}>
              <PixelIcon
                name="speaker"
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
        </GlassSurface>
      </View>

      {/* Language Picker Modal (pixelated font) */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setLangModalOpen(false)}>
          <Pressable onPress={() => {}} style={styles.modalCardWrap}>
            <GlassSurface
              radius={Radii.card}
              blurPx={22}
              intensity={34}
              borderColor={palette.borderStrong}
              contentStyle={styles.modalCard}>
              <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
                LANGUAGE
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
                        <Text style={{ color: palette.accent, fontSize: 11, fontFamily: PixelFonts.pixel }}>
                          *
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </GlassSurface>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Microphone Source Device List Modal */}
      <Modal
        visible={micModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMicModalOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setMicModalOpen(false)}>
          <Pressable onPress={() => {}} style={styles.modalCardWrap}>
            <GlassSurface
              radius={Radii.card}
              blurPx={22}
              intensity={34}
              borderColor={palette.borderStrong}
              contentStyle={styles.modalCard}>
              <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
                MIC SOURCE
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
                          styles.modalRowTextSans,
                          { color: active ? palette.accent : palette.textPrimary, flex: 1 },
                        ]}
                        numberOfLines={1}>
                        {d.label}
                      </Text>
                      {active ? (
                        <Text style={{ color: palette.accent, fontSize: 11, fontFamily: PixelFonts.pixel }}>
                          *
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </GlassSurface>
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
    gap: 14,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  langBtn: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: 'center',
  },
  langBtnText: {
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.4,
  },
  micSettingsBtn: {
    width: 42,
    height: 42,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  deckPad: {
    width: 192,
    height: 172,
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
  pxWaveBox: {
    width: '100%',
    height: 66,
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
    width: 9,
    gap: 4,
  },
  pxHalfUp: {
    height: 28,
    flexDirection: 'column-reverse',
    alignItems: 'center',
    gap: 2,
  },
  pxHalfDown: {
    height: 28,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  pxSq: {
    width: 6,
    height: 6,
  },
  chipWaveBox: {
    width: '100%',
    height: 66,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  chipCol: {
    width: 10,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  chipCap: {
    width: 9,
    height: 4,
  },
  chipSpacer: {
    height: 2,
  },
  chipBrick: {
    width: 9,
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
  replyGlass: {
    flex: 1,
    minHeight: 120,
  },
  replyCard: {
    flex: 1,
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
  modalCardWrap: {
    width: '100%',
    maxWidth: 340,
    maxHeight: '70%',
  },
  modalCard: {
    padding: Space.md,
    gap: Space.xs,
  },
  modalTitle: {
    fontSize: 10,
    fontFamily: PixelFonts.pixel,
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
    fontSize: 9,
    fontFamily: PixelFonts.pixel,
  },
  modalRowTextSans: {
    fontSize: 13,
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
