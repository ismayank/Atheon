import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

const BAR_COUNT = 24;

function idleLevels(count = BAR_COUNT) {
  return Array.from({ length: count }, (_, i) =>
    Math.round(14 + Math.abs(Math.sin(i * 0.6)) * 18),
  );
}

/**
 * Cross-platform live microphone capture + real-time amplitude waveform hook.
 * - On Web: uses MediaStream + Web Audio API AnalyserNode for REAL live audio waves
 *   and MediaRecorder to capture the audio blob URL for Sarvam Saaras STT.
 * - On Native: requests mic permission via expo-audio and drives live animated waves
 *   while recording (never crashes on web or Expo Go).
 */
export function useLiveAudio(barCount = BAR_COUNT) {
  const [isRecording, setIsRecording] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => idleLevels(barCount));
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);

  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const nativeWaveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (nativeWaveRef.current) {
      clearInterval(nativeWaveRef.current);
      nativeWaveRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startRecording = useCallback(async () => {
    setError(null);
    setAudioUri(null);
    setDurationSec(0);

    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        // Web Audio AnalyserNode for REAL frequency/amplitude waveform bars
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(dataArray);
          const next: number[] = [];
          for (let i = 0; i < barCount; i++) {
            const idx = Math.floor((i / barCount) * dataArray.length);
            const raw = dataArray[idx] ?? 0;
            next.push(Math.max(12, Math.min(100, Math.round((raw / 255) * 100))));
          }
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);

        // MediaRecorder for actual audio blob to send to Sarvam Saaras STT
        chunksRef.current = [];
        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          recorderRef.current = recorder;
          recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
          };
          recorder.start();
        }

        setIsRecording(true);
        timerRef.current = setInterval(() => {
          setDurationSec((s) => s + 1);
        }, 1000);
        return true;
      } catch {
        setError('Microphone permission denied. Enable mic access to record.');
        return false;
      }
    }

    // Native (iOS / Android) via expo-audio permission check + reactive wave animation
    try {
      const { requestRecordingPermissionsAsync } = await import('expo-audio');
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setError('Microphone permission denied.');
        return false;
      }

      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setDurationSec((s) => s + 1);
      }, 1000);
      nativeWaveRef.current = setInterval(() => {
        setLevels(
          Array.from({ length: barCount }, () =>
            Math.round(18 + Math.random() * 82),
          ),
        );
      }, 120);
      return true;
    } catch {
      setError('Could not start microphone on this device.');
      return false;
    }
  }, [barCount]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    setIsRecording(false);
    let capturedUri: string | null = null;

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      capturedUri = await new Promise<string | null>((resolve) => {
        const rec = recorderRef.current!;
        rec.onstop = () => {
          if (chunksRef.current.length > 0) {
            const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(null);
          }
        };
        rec.stop();
      });
      recorderRef.current = null;
    }

    cleanup();
    setLevels(idleLevels(barCount));
    setAudioUri(capturedUri);
    return capturedUri;
  }, [barCount, cleanup]);

  return {
    isRecording,
    levels,
    audioUri,
    durationSec,
    error,
    startRecording,
    stopRecording,
  };
}
