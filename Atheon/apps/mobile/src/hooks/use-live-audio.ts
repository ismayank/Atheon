import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useJourney } from '@/context/journey-context';
import { captureGate } from '@/services/device-consent';

const BAR_COUNT = 24;
const TARGET_SAMPLE_RATE = 16000;
const UI_UPDATE_INTERVAL_MS = 50; // ~20 fps keeps RN Web & native smooth
const MAX_PCM_SECONDS = 120; // ~3.8 MiB WAV at 16 kHz mono 16-bit (< 5 MiB API limit)

function idleLevels(count = BAR_COUNT) {
  return Array.from({ length: count }, (_, i) =>
    Math.round(14 + Math.abs(Math.sin(i * 0.6)) * 18),
  );
}

/**
 * Downsamples Float32 PCM samples to 16 kHz mono 16-bit RIFF/WAVE Blob.
 * Using bucket averaging avoids aliasing when downsampling from 48 kHz / 44.1 kHz / 24 kHz.
 */
function encodeWavBlob(chunks: Float32Array[], sourceSampleRate: number): Blob | null {
  const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
  if (totalSamples === 0 || !Number.isFinite(sourceSampleRate) || sourceSampleRate <= 0) {
    return null;
  }

  const merged = new Float32Array(totalSamples);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  let pcm: Float32Array;
  let sampleRate = sourceSampleRate;
  if (sourceSampleRate > TARGET_SAMPLE_RATE) {
    const ratio = sourceSampleRate / TARGET_SAMPLE_RATE;
    const outLength = Math.floor(merged.length / ratio);
    if (outLength <= 0) return null;
    pcm = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
      let acc = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        acc += merged[j];
        count++;
      }
      pcm[i] = count > 0 ? acc / count : merged[start];
    }
    sampleRate = TARGET_SAMPLE_RATE;
  } else {
    pcm = merged;
  }

  const dataLength = pcm.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let pos = 44;
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    pos += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Cross-platform live microphone capture + real-time amplitude waveform hook.
 * - On Web: MediaStream + AudioContext (with silent sink so frames always flow) +
 *   direct 16 kHz mono WAV capture (with MediaRecorder fallback) + speech-band FFT waveform.
 * - On Native (iOS / Android): expo-audio AudioRecorder recording real .m4a audio + metering-driven waves.
 */
export function useLiveAudio(barCount = BAR_COUNT) {
  const { micEnabled } = useJourney();
  const gate = useMemo(() => captureGate(), []);
  const [isRecording, setIsRecording] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => idleLevels(barCount));
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [activeMicLabel, setActiveMicLabel] = useState<string>('');
  const [peakLevel, setPeakLevel] = useState<number>(0);
  const [liveLevel, setLiveLevel] = useState<number>(0);
  const [micMuted, setMicMuted] = useState(false);
  const [audioDevices, setAudioDevices] = useState<{ id: string; label: string }[]>([]);

  const rafRef = useRef<number | null>(null);
  const uiTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sinkGainRef = useRef<GainNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const nativeRecorderRef = useRef<{
    stop: () => Promise<void>;
    uri: string | null;
    getStatus: () => { metering?: number };
  } | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const pcmSampleCountRef = useRef(0);
  const sampleRateRef = useRef(48000);
  const liveEnergyRef = useRef(0);
  const peakSeenRef = useRef(0);
  const chunksRef = useRef<Blob[]>([]);
  const nativeWaveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshDevices = useCallback(async () => {
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return [];
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const inputs = all
        .filter((d) => d.kind === 'audioinput')
        .map((d, i) => ({
          id: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      setAudioDevices(inputs);
      return inputs;
    } catch {
      return [];
    }
  }, []);

  const cleanup = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (uiTimerRef.current) {
      clearInterval(uiTimerRef.current);
      uiTimerRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (nativeWaveRef.current) {
      clearInterval(nativeWaveRef.current);
      nativeWaveRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current = null;
    }
    if (sinkGainRef.current) {
      try {
        sinkGainRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      sinkGainRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onmute = null;
        t.onunmute = null;
        t.stop();
      });
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.enumerateDevices
    ) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((all) => {
          if (!active) return;
          const inputs = all
            .filter((d) => d.kind === 'audioinput')
            .map((d, i) => ({
              id: d.deviceId,
              label: d.label || `Microphone ${i + 1}`,
            }));
          setAudioDevices(inputs);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      cleanup();
    };
  }, [cleanup]);

  const startRecording = useCallback(
    async (preferredDeviceId?: string) => {
      const permitted = gate.begin();
      if (!permitted) {
        setError('Microphone is off in ATEHON. Enable it in Profile → Sensors & access.');
        return false;
      }
      cleanup();
      setError(null);
      setAudioUri(null);
      setDurationSec(0);
      setPeakLevel(0);
      setLiveLevel(0);
      setMicMuted(false);
      pcmChunksRef.current = [];
      pcmSampleCountRef.current = 0;
      chunksRef.current = [];
      liveEnergyRef.current = 0;
      peakSeenRef.current = 0;

      if (Platform.OS === 'web') {
        if (
          typeof navigator === 'undefined' ||
          !navigator.mediaDevices?.getUserMedia
        ) {
          setError(
            'Microphone API unavailable in this browser context. Open http://localhost:8081 (HTTPS or localhost required).',
          );
          return false;
        }

        // Create and resume AudioContext synchronously inside the user gesture
        // so Chrome/Safari never leave it stuck in "suspended".
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        let audioCtx: AudioContext | null = null;
        try {
          audioCtx = new AudioCtx();
          audioCtxRef.current = audioCtx;
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }
        } catch {
          audioCtx = null;
        }

        try {
          const baseAudio: MediaTrackConstraints = {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          };

          let stream: MediaStream;
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: preferredDeviceId
                ? { ...baseAudio, deviceId: { exact: preferredDeviceId } }
                : baseAudio,
            });
          } catch (firstErr) {
            const firstName = firstErr instanceof Error ? firstErr.name : '';
            if (
              permitted() && preferredDeviceId &&
              (firstName === 'OverconstrainedError' || firstName === 'NotFoundError')
            ) {
              stream = await navigator.mediaDevices.getUserMedia({ audio: baseAudio });
            } else {
              throw firstErr;
            }
          }

          if (!permitted()) { stream.getTracks().forEach(track => track.stop()); return false; }
          streamRef.current = stream;
          const track = stream.getAudioTracks()[0];
          setActiveMicLabel(track?.label || 'Default microphone');
          setMicMuted(Boolean(track?.muted));
          if (track) {
            track.onmute = () => setMicMuted(true);
            track.onunmute = () => setMicMuted(false);
          }

          // Re-enumerate once permission is granted so real labels are available
          refreshDevices();

          if (audioCtx) {
            if (audioCtx.state === 'suspended') {
              await audioCtx.resume().catch(() => {});
            }
            if (!permitted()) return false;
            sampleRateRef.current = audioCtx.sampleRate || 48000;

            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 512; // ~94 Hz/bin at 48 kHz; covers speech well
            analyser.smoothingTimeConstant = 0.55;
            source.connect(analyser);

            // Connect through a silent GainNode -> destination so Chrome, Safari,
            // and Bluetooth HFP always pull audio frames through the graph.
            const muteGain = audioCtx.createGain();
            muteGain.gain.value = 0;
            sinkGainRef.current = muteGain;
            muteGain.connect(audioCtx.destination);

            if (typeof audioCtx.createScriptProcessor === 'function') {
              const processor = audioCtx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;
              const maxSamples = Math.floor(sampleRateRef.current * MAX_PCM_SECONDS);

              processor.onaudioprocess = (event) => {
                const input = event.inputBuffer.getChannelData(0);
                if (!input || input.length === 0) return;

                if (pcmSampleCountRef.current < maxSamples) {
                  const copy = new Float32Array(input.length);
                  copy.set(input);
                  pcmChunksRef.current.push(copy);
                  pcmSampleCountRef.current += copy.length;
                }

                // Compute RMS + peak from the exact samples being recorded.
                let sumSq = 0;
                let peak = 0;
                for (let i = 0; i < input.length; i++) {
                  const s = input[i];
                  sumSq += s * s;
                  const a = Math.abs(s);
                  if (a > peak) peak = a;
                }
                const rms = Math.sqrt(sumSq / input.length);
                const energy = Math.min(
                  100,
                  Math.round(Math.max(rms * 420, peak * 180)),
                );
                liveEnergyRef.current = energy;
                if (energy > peakSeenRef.current) {
                  peakSeenRef.current = energy;
                }
              };

              analyser.connect(processor);
              processor.connect(muteGain);
            } else {
              analyser.connect(muteGain);
            }

            const freqData = new Uint8Array(analyser.frequencyBinCount);
            const timeData = new Uint8Array(analyser.fftSize);
            // Focus on speech band: ~90 Hz .. ~4 kHz
            const minBin = 1;
            const maxBin = Math.min(
              freqData.length - 1,
              Math.max(barCount + 1, Math.round(4000 / ((audioCtx.sampleRate || 48000) / analyser.fftSize))),
            );

            // Throttled ~20 fps state update (avoids 120 fps React re-render jank).
            let lastPeakReported = -1;
            uiTimerRef.current = setInterval(() => {
              analyser.getByteTimeDomainData(timeData);
              let tPeak = 0;
              for (let i = 0; i < timeData.length; i++) {
                const dev = Math.abs(timeData[i] - 128);
                if (dev > tPeak) tPeak = dev;
              }
              const analyserEnergy = Math.min(100, Math.round((tPeak / 48) * 100));
              const energy = Math.max(liveEnergyRef.current, analyserEnergy);
              setLiveLevel(energy);
              if (energy > peakSeenRef.current) {
                peakSeenRef.current = energy;
              }
              if (peakSeenRef.current !== lastPeakReported) {
                lastPeakReported = peakSeenRef.current;
                setPeakLevel(peakSeenRef.current);
              }

              analyser.getByteFrequencyData(freqData);
              const next: number[] = [];
              const span = Math.max(1, maxBin - minBin);
              for (let i = 0; i < barCount; i++) {
                const startBin = minBin + Math.floor((i / barCount) * span);
                const endBin = Math.max(
                  startBin + 1,
                  minBin + Math.floor(((i + 1) / barCount) * span),
                );
                let bucketMax = 0;
                for (let b = startBin; b < endBin && b < freqData.length; b++) {
                  if (freqData[b] > bucketMax) bucketMax = freqData[b];
                }
                const freqVal = Math.round((bucketMax / 255) * 135);
                const blended = Math.max(
                  freqVal,
                  Math.round(energy * (0.55 + Math.sin(i * 0.45 + Date.now() / 180) * 0.2)),
                );
                next.push(Math.max(10, Math.min(100, blended)));
              }
              setLevels(next);
            }, UI_UPDATE_INTERVAL_MS);
          }

          // Backup MediaRecorder in case PCM WAV capture isn't available.
          if (!processorRef.current && typeof MediaRecorder !== 'undefined') {
            const preferredTypes = [
              'audio/webm;codecs=opus',
              'audio/webm',
              'audio/mp4',
              'audio/ogg;codecs=opus',
            ];
            const supported = preferredTypes.find((t) =>
              MediaRecorder.isTypeSupported?.(t),
            );
            let recorder: MediaRecorder;
            try {
              recorder = supported
                ? new MediaRecorder(stream, { mimeType: supported })
                : new MediaRecorder(stream);
            } catch {
              recorder = new MediaRecorder(stream);
            }
            recorderRef.current = recorder;
            recorder.ondataavailable = (e) => {
              if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
            };
            recorder.start(250);
          } else if (!processorRef.current) {
            cleanup();
            setError('Audio recording is not supported in this browser.');
            return false;
          }

          setIsRecording(true);
          timerRef.current = setInterval(() => {
            setDurationSec((s) => s + 1);
          }, 1000);
          return true;
        } catch (err) {
          cleanup();
          const name = err instanceof Error ? err.name : '';
          const msg = err instanceof Error ? err.message : String(err);
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setError(
              'Microphone permission denied. Allow mic access in browser settings and reload.',
            );
          } else if (name === 'NotFoundError') {
            setError('No microphone detected on this device.');
          } else if (name === 'NotReadableError') {
            setError(
              'Microphone is busy or could not be read. Close other apps using the mic or pick another input.',
            );
          } else {
            setError(`Mic error (${name || 'unknown'}): ${msg}`);
          }
          return false;
        }
      }

      // Native (iOS / Android) real audio recording via expo-audio
      try {
        const expoAudio = await import('expo-audio');
        if (!permitted()) return false;
        const perm = await expoAudio.requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setError('Microphone permission denied.');
          return false;
        }

        if (!permitted()) return false;
        await expoAudio.setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });

        const recorder = new expoAudio.AudioModule.AudioRecorder({
          ...expoAudio.RecordingPresets.HIGH_QUALITY,
          isMeteringEnabled: true,
        });
        await recorder.prepareToRecordAsync();
        if (!permitted()) { recorder.release(); return false; }
        recorder.record();
        nativeRecorderRef.current = recorder;
        setActiveMicLabel('Device microphone');

        setIsRecording(true);
        timerRef.current = setInterval(() => {
          setDurationSec((s) => s + 1);
        }, 1000);

        nativeWaveRef.current = setInterval(() => {
          let energy = 18;
          try {
            const status = recorder.getStatus();
            if (typeof status.metering === 'number') {
              // Map dB (-60..0) -> 10..100
              const normalized = Math.max(0, Math.min(1, (status.metering + 60) / 60));
              energy = Math.round(10 + normalized * 90);
            }
          } catch {
            energy = 24;
          }
          if (energy > peakSeenRef.current) {
            peakSeenRef.current = energy;
            setPeakLevel(energy);
          }
          setLiveLevel(energy);
          setLevels((prev) => [
            ...prev.slice(1),
            Math.max(10, Math.min(100, Math.round(energy * (0.78 + Math.random() * 0.35)))),
          ]);
        }, 80);

        return true;
      } catch (err) {
        cleanup();
        setError(
          err instanceof Error
            ? `Could not start recording: ${err.message}`
            : 'Could not start microphone on this device.',
        );
        return false;
      }
    },
    [barCount, cleanup, refreshDevices, gate],
  );

  const stopRecording = useCallback(async (): Promise<string | null> => {
    gate.cancel();
    setIsRecording(false);
    let capturedUri: string | null = null;

    if (pcmChunksRef.current.length > 0) {
      const wavBlob = encodeWavBlob(pcmChunksRef.current, sampleRateRef.current);
      if (wavBlob) {
        capturedUri = URL.createObjectURL(wavBlob);
      }
      pcmChunksRef.current = [];
      pcmSampleCountRef.current = 0;
    }

    if (!capturedUri && recorderRef.current && recorderRef.current.state !== 'inactive') {
      capturedUri = await new Promise<string | null>((resolve) => {
        const rec = recorderRef.current!;
        rec.onstop = () => {
          if (chunksRef.current.length > 0) {
            const actualType =
              rec.mimeType || chunksRef.current[0]?.type || 'audio/webm';
            const blob = new Blob(chunksRef.current, { type: actualType });
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(null);
          }
        };
        try {
          rec.requestData?.();
        } catch {
          // Ignore requestData errors on browsers that disallow it during stop
        }
        rec.stop();
      });
      recorderRef.current = null;
    } else if (recorderRef.current) {
      recorderRef.current = null;
    }

    if (!capturedUri && nativeRecorderRef.current) {
      try {
        await nativeRecorderRef.current.stop();
        capturedUri = nativeRecorderRef.current.uri;
        const expoAudio = await import('expo-audio');
        await expoAudio.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        capturedUri = null;
      }
      nativeRecorderRef.current = null;
    }

    cleanup();
    setLevels(idleLevels(barCount));
    setLiveLevel(0);
    setAudioUri(capturedUri);
    return capturedUri;
  }, [barCount, cleanup, gate]);

  const cancelRecording = useCallback(async () => {
    gate.cancel();
    setIsRecording(false);
    pcmChunksRef.current = [];
    pcmSampleCountRef.current = 0;
    chunksRef.current = [];
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
      recorderRef.current = null;
    }
    const native = nativeRecorderRef.current;
    nativeRecorderRef.current = null;
    cleanup();
    setLevels(idleLevels(barCount));
    setLiveLevel(0);
    setMicMuted(false);
    if (native) {
      try {
        await native.stop();
        if (native.uri) {
          const { File } = await import('expo-file-system');
          const file = new File(native.uri);
          if (file.exists) file.delete();
        }
      } catch {
        // Ignore
      }
    }
  }, [barCount, cleanup, gate]);

  useLayoutEffect(() => {
    gate.allow(micEnabled);
    return () => { gate.allow(false); void cancelRecording(); };
  }, [micEnabled, cancelRecording, gate]);

  return {
    isRecording,
    levels,
    audioUri,
    durationSec,
    error,
    activeMicLabel,
    peakLevel,
    liveLevel,
    micMuted,
    audioDevices,
    startRecording,
    stopRecording,
    cancelRecording,
    refreshDevices,
  };
}
