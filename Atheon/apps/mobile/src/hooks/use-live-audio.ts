import { useEffect, useRef, useState } from 'react';
import {
  RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync,
  useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';

function revoke(uri: string | null) {
  if (uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

async function readRecording(uri: string) {
  if (!/^(file|content|blob):/.test(uri)) throw new Error('Expected a local microphone recording.');
  const blob = await (await fetch(uri)).blob();
  if (!blob.size) throw new Error('No audio captured.');
  if (blob.size > 5 * 1024 * 1024) throw new Error('Recording exceeds 5 MiB. Try a shorter recording.');
  const audioBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Could not read this recording.'));
    reader.readAsDataURL(blob);
  });
  if (!audioBase64) throw new Error('Could not read this recording.');
  return { audioBase64, mimeType: blob.type.split(';')[0] || 'audio/mp4' };
}

export function useLiveAudio() {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 250);
  const [recording, setRecording] = useState(false);
  const active = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (active.current) {
        active.current = false;
        void Promise.resolve().then(() => recorder.stop()).then(() => revoke(recorder.uri)).catch(() => {}).finally(() => {
          void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        });
      }
    };
  }, [recorder]);

  async function start() {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) throw new Error('Microphone access was denied. You can type instead.');
    if (!mounted.current) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      if (!mounted.current) {
        await recorder.stop();
        revoke(recorder.uri);
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      active.current = true;
      setRecording(true);
    } catch (e) {
      await setAudioModeAsync({ allowsRecording: false });
      throw e;
    }
  }

  async function finish() {
    active.current = false;
    setRecording(false);
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      if (!uri) throw new Error('No audio captured.');
      return await readRecording(uri);
    } finally {
      revoke(uri);
      await setAudioModeAsync({ allowsRecording: false });
    }
  }
  const level = recording && typeof state.metering === 'number'
    ? Math.max(0, Math.min(1, (state.metering + 60) / 60)) : 0;
  return { recording, level, seconds: Math.floor(state.durationMillis / 1000), start, finish };
}
