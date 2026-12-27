import { Platform } from 'react-native';
import { API_BASE_URL } from '@/services/api-hooks';
import { secureAuthStorage } from '@/services/secure-auth';

async function getAiHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const raw = await secureAuthStorage.loadSession();
    if (raw) {
      const parsed = JSON.parse(raw) as { tokens?: { accessToken?: string } };
      const token = parsed?.tokens?.accessToken;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Ignore invalid session JSON
  }
  return headers;
}

export const SARVAM_LANGUAGES = [
  { code: 'en-IN', short: 'EN', label: 'English' },
  { code: 'hi-IN', short: 'HI', label: 'हिन्दी' },
  { code: 'ta-IN', short: 'TA', label: 'தமிழ்' },
  { code: 'te-IN', short: 'TE', label: 'తెలుగు' },
  { code: 'kn-IN', short: 'KN', label: 'ಕನ್ನಡ' },
  { code: 'bn-IN', short: 'BN', label: 'বাংলা' },
  { code: 'mr-IN', short: 'MR', label: 'मराठी' },
  { code: 'gu-IN', short: 'GU', label: 'ગુજરાતી' },
  { code: 'ml-IN', short: 'ML', label: 'മലയാളം' },
  { code: 'pa-IN', short: 'PA', label: 'ਪੰਜਾਬੀ' },
  { code: 'od-IN', short: 'OD', label: 'ଓଡ଼ିଆ' },
] as const;

export type SarvamLanguageCode = (typeof SARVAM_LANGUAGES)[number]['code'];

export type FeelingOption = 'Fresh' | 'Okay' | 'Sore' | 'Pain';

export type TodaysCallResult = {
  decision: 'Go hard' | 'Keep it light' | 'Rest' | string;
  confidence: number;
  probabilities: Record<string, number>;
  energyLevel: number;
  reason: string;
  actions: {
    train: string;
    eat: string;
    drink: string;
  };
  explanation: string;
  inputs?: {
    feeling: FeelingOption;
    sleep_hours: number | null;
    recent_training: { sessions_last_7d: number; today_volume_kg: number } | null;
    steps_today: number;
    step_goal: number;
    water_liters: number;
    water_goal_liters: number;
    protein_grams: number;
    protein_goal_grams: number;
  };
  painOverride?: boolean;
  isSampleData?: boolean;
  model: string;
  explainerModel: string;
  language: SarvamLanguageCode;
  generatedAt?: string;
};

let activeWebAudio: HTMLAudioElement | null = null;
let activeNativePlayer: { play: () => void; remove: () => void } | null = null;
const SILENT_WAV_URI =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

/**
 * Unlocks web HTMLAudioElement playback inside a user click gesture so
 * async coach replies (STT -> LLM -> TTS) can autoplay without browser blocking.
 */
export function unlockAudioPlayback(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof Audio === 'undefined') {
    return;
  }
  try {
    if (!activeWebAudio) {
      activeWebAudio = new Audio(SILENT_WAV_URI);
    } else {
      activeWebAudio.pause();
      activeWebAudio.src = SILENT_WAV_URI;
    }
    const p = activeWebAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  } catch {
    // Ignore unlock errors; user can still tap Listen manually
  }
}

export function stopAudioPlayback(): void {
  if (activeWebAudio) {
    try {
      activeWebAudio.onended = null;
      activeWebAudio.onerror = null;
      activeWebAudio.pause();
      activeWebAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  if (activeNativePlayer) {
    try {
      activeNativePlayer.remove();
    } catch {
      // Ignore
    }
    activeNativePlayer = null;
  }
}

export async function playWavBase64(
  audioBase64: string,
  onEnd?: () => void,
): Promise<boolean> {
  const dataUri = `data:audio/wav;base64,${audioBase64}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof Audio !== 'undefined') {
    if (!activeWebAudio) {
      activeWebAudio = new Audio();
    } else {
      activeWebAudio.onended = null;
      activeWebAudio.onerror = null;
      activeWebAudio.pause();
    }
    activeWebAudio.src = dataUri;
    activeWebAudio.currentTime = 0;
    activeWebAudio.onended = () => {
      onEnd?.();
    };
    activeWebAudio.onerror = () => {
      onEnd?.();
    };
    await activeWebAudio.play();
    return true;
  }

  try {
    if (activeNativePlayer) {
      activeNativePlayer.remove();
      activeNativePlayer = null;
    }
    const { createAudioPlayer } = await import('expo-audio');
    const player = createAudioPlayer({ uri: dataUri });
    activeNativePlayer = player;
    const sub = (
      player as unknown as {
        addListener?: (
          event: string,
          cb: (status: { didJustFinish?: boolean }) => void,
        ) => { remove: () => void };
      }
    ).addListener?.('playbackStatusUpdate', (status) => {
      if (status?.didJustFinish) {
        sub?.remove();
        onEnd?.();
      }
    });
    player.play();
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export type CoachContextSnapshot = {
  goalName: string;
  kcalTarget: number;
  kcalConsumed: number;
  proteinTarget: number;
  proteinConsumed: number;
  steps: number;
  stepGoal: number;
  waterL: number;
  waterGoalL: number;
  sleepHours: number;
  readiness: number;
  totalVolumeKg: number;
  sessionsCount: number;
};

export type CoachReply = {
  toolLabel: string;
  reply: string;
};

export type ParsedMealItem = {
  name: string;
  serving: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

function inferMimeType(uri: string, blobType: string): string {
  const cleanBlob = (blobType || '').split(';')[0].trim().toLowerCase();
  if (cleanBlob.startsWith('audio/')) return cleanBlob;

  const lower = uri.toLowerCase();
  if (lower.includes('.m4a') || lower.includes('.mp4') || lower.includes('.aac')) return 'audio/mp4';
  if (lower.includes('.wav')) return 'audio/wav';
  if (lower.includes('.mp3')) return 'audio/mpeg';
  if (lower.includes('.ogg')) return 'audio/ogg';
  if (lower.includes('.webm')) return 'audio/webm';
  return 'audio/mp4';
}

async function blobUriToBase64(uri: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    const mimeType = inferMimeType(uri, blob.type);
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result ?? ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType };
  } catch {
    return null;
  }
}

/**
 * Client-side Sarvam AI gateway.
 * All Sarvam API keys stay strictly on the NestJS backend (/api/v1/ai/*).
 */
export const sarvamAi = {
  async transcribeAudio(
    audioUri: string | null,
    language: SarvamLanguageCode | 'unknown' = 'en-IN',
  ): Promise<{ transcript: string; provider: 'sarvam-backend' | 'error'; error?: string }> {
    if (!audioUri) {
      return {
        transcript: '',
        provider: 'error',
        error: 'No audio captured. Please check microphone access and try again.',
      };
    }

    const encoded = await blobUriToBase64(audioUri);
    if (!encoded?.base64) {
      return {
        transcript: '',
        provider: 'error',
        error: 'Could not read recorded audio file.',
      };
    }

    try {
      const res = await fetch(`${API_BASE_URL}/ai/speech-to-text`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({
          audioBase64: encoded.base64,
          mimeType: encoded.mimeType,
          language,
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        return {
          transcript: '',
          provider: 'error',
          error: `STT failed (${res.status}): ${errBody}`,
        };
      }
      const data = (await res.json()) as { transcript?: string };
      return {
        transcript: (data.transcript ?? '').trim(),
        provider: 'sarvam-backend',
      };
    } catch {
      return {
        transcript: '',
        provider: 'error',
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }
  },

  async parseMeal(transcript: string): Promise<{
    items: ParsedMealItem[];
    provider: 'sarvam-backend' | 'error';
    error?: string;
  }> {
    const trimmed = transcript.trim();
    if (!trimmed) {
      return { items: [], provider: 'error', error: 'Transcript is empty.' };
    }
    try {
      const res = await fetch(`${API_BASE_URL}/ai/parse-meal`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ transcript: trimmed }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        return {
          items: [],
          provider: 'error',
          error: `Meal parse failed (${res.status}): ${errBody}`,
        };
      }
      const data = (await res.json()) as { items?: ParsedMealItem[] };
      return {
        items: Array.isArray(data.items) ? data.items : [],
        provider: 'sarvam-backend',
      };
    } catch {
      return {
        items: [],
        provider: 'error',
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }
  },

  async speakText(
    text: string,
    language: SarvamLanguageCode = 'en-IN',
    onEnd?: () => void,
  ): Promise<{
    spoke: boolean;
    audioBase64?: string;
    provider: 'bulbul:v3' | 'error';
    error?: string;
  }> {
    const trimmed = text.trim();
    if (!trimmed) {
      return { spoke: false, provider: 'error', error: 'Nothing to speak.' };
    }
    let data: { audioBase64?: string };
    try {
      const res = await fetch(`${API_BASE_URL}/ai/text-to-speech`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ text: trimmed.slice(0, 2500), language }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        return {
          spoke: false,
          provider: 'error',
          error: `Bulbul TTS failed (${res.status}): ${errBody}`,
        };
      }
      data = (await res.json()) as { audioBase64?: string };
    } catch {
      return {
        spoke: false,
        provider: 'error',
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }

    if (!data.audioBase64) {
      return { spoke: false, provider: 'error', error: 'Bulbul returned no audio.' };
    }

    try {
      const played = await playWavBase64(data.audioBase64, onEnd);
      if (!played) {
        return {
          spoke: false,
          audioBase64: data.audioBase64,
          provider: 'error',
          error: 'Could not play synthesized audio on this device.',
        };
      }
      return { spoke: true, audioBase64: data.audioBase64, provider: 'bulbul:v3' };
    } catch (playErr) {
      const isAutoplay =
        playErr instanceof Error && playErr.name === 'NotAllowedError';
      return {
        spoke: false,
        audioBase64: data.audioBase64,
        provider: 'error',
        error: isAutoplay
          ? 'Browser blocked autoplay — tap "Listen · Bulbul" to play the reply.'
          : 'Could not play reply audio. Tap "Listen · Bulbul" to retry.',
      };
    }
  },

  async translateText(
    text: string,
    targetLanguage: SarvamLanguageCode,
    sourceLanguage: SarvamLanguageCode | 'auto' = 'en-IN',
    model: 'mayura:v1' | 'sarvam-translate:v1' = 'mayura:v1',
  ): Promise<{ translatedText: string; provider: 'sarvam-backend' | 'error'; error?: string }> {
    const trimmed = text.trim();
    if (!trimmed || sourceLanguage === targetLanguage) {
      return { translatedText: trimmed, provider: 'sarvam-backend' };
    }
    try {
      const res = await fetch(`${API_BASE_URL}/ai/translate`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({
          text: trimmed,
          sourceLanguage,
          targetLanguage,
          model,
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        return {
          translatedText: trimmed,
          provider: 'error',
          error: `Translate failed (${res.status}): ${errBody}`,
        };
      }
      const data = (await res.json()) as { translatedText?: string };
      return {
        translatedText: (data.translatedText ?? trimmed).trim(),
        provider: 'sarvam-backend',
      };
    } catch {
      return {
        translatedText: trimmed,
        provider: 'error',
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }
  },

  async getTodaysCall(input: {
    feeling: FeelingOption;
    sleepHours: number | null;
    recentTraining: { sessionsCount: number; todayVolumeKg: number } | null;
    steps: number;
    stepGoal: number;
    waterL: number;
    waterGoalL: number;
    proteinConsumed: number;
    proteinTarget: number;
    soreness: 'Low' | 'Moderate' | 'High';
    isSampleData?: boolean;
    language: SarvamLanguageCode;
  }): Promise<{ result?: TodaysCallResult; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/todays-call`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const errBody = await res.text();
        return { error: `Prism failed (${res.status}): ${errBody}` };
      }
      const data = (await res.json()) as TodaysCallResult;
      // Client-side defense in depth: Pain ALWAYS returns Rest.
      if (input.feeling === 'Pain') {
        data.decision = 'Rest';
        data.confidence = 1;
        data.probabilities = { 'Go hard': 0, 'Keep it light': 0, Rest: 1 };
        data.painOverride = true;
      }
      return { result: data };
    } catch {
      return { error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.` };
    }
  },

  async chatWithCoach(
    prompt: string,
    ctx: CoachContextSnapshot,
    language: SarvamLanguageCode = 'en-IN',
  ): Promise<CoachReply> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ prompt, context: ctx, language }),
      });
      if (res.ok) {
        const data = (await res.json()) as { toolLabel?: string; reply?: string };
        if (data.reply) {
          return {
            toolLabel: data.toolLabel ?? `sarvam-105b-conversations · ${language}`,
            reply: data.reply,
          };
        }
      }
    } catch {
      // Fall through to error message
    }

    return {
      toolLabel: 'sarvam-backend · unreachable',
      reply: `Could not reach the Sarvam AI server at ${API_BASE_URL}. Please check that the API server is running and try again.`,
    };
  },

  generateDietPlan(ctx: CoachContextSnapshot): string {
    const kcalLeft = Math.max(0, ctx.kcalTarget - ctx.kcalConsumed);
    const proteinLeft = Math.max(0, ctx.proteinTarget - ctx.proteinConsumed);
    if (proteinLeft > 40) {
      return `Paneer tikka / chicken tikka (180 g) + 2 rotis + salad · ~480 kcal, ${Math.min(48, proteinLeft)} g protein`;
    }
    return `Dal + 2 rotis + 150 g curd · ~${Math.min(420, Math.max(250, kcalLeft))} kcal, balanced macros`;
  },

  async parseWorkout(transcript: string): Promise<{
    sets: { exercise: string; reps: number; weightKg: number | null }[];
    provider: 'sarvam-backend' | 'error';
  }> {
    const trimmed = transcript.trim();
    if (!trimmed) return { sets: [], provider: 'sarvam-backend' };
    try {
      const res = await fetch(`${API_BASE_URL}/ai/parse-workout`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ transcript: trimmed }),
      });
      if (!res.ok) return { sets: [], provider: 'error' };
      const data = (await res.json()) as {
        sets?: { exercise: string; reps: number; weightKg: number | null }[];
      };
      return {
        sets: Array.isArray(data.sets) ? data.sets : [],
        provider: 'sarvam-backend',
      };
    } catch {
      return { sets: [], provider: 'error' };
    }
  },

  async dictateWorkout(
    audioUri: string | null,
    language: SarvamLanguageCode = 'en-IN',
  ): Promise<{
    transcript: string;
    text: string;
    sets: { exercise: string; reps: number; weightKg: number | null }[];
    model?: string;
    error?: string;
  }> {
    if (!audioUri) {
      return { transcript: '', text: '', sets: [], error: 'No audio captured.' };
    }
    const encoded = await blobUriToBase64(audioUri);
    if (!encoded?.base64) {
      return { transcript: '', text: '', sets: [], error: 'Could not read audio clip.' };
    }
    try {
      const res = await fetch(`${API_BASE_URL}/ai/dictate-workout`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({
          audioBase64: encoded.base64,
          mimeType: encoded.mimeType,
          language,
        }),
      });
      if (!res.ok) {
        return { transcript: '', text: '', sets: [], error: `Dictate failed (${res.status})` };
      }
      const data = (await res.json()) as {
        transcript?: string;
        text?: string;
        sets?: { exercise: string; reps: number; weightKg: number | null }[];
        model?: string;
      };
      return {
        transcript: data.transcript ?? '',
        text: data.text ?? data.transcript ?? '',
        sets: Array.isArray(data.sets) ? data.sets : [],
        model: data.model,
      };
    } catch {
      return {
        transcript: '',
        text: '',
        sets: [],
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }
  },

  async analyzeMealPhoto(
    imageBase64: string,
    mimeType = 'image/jpeg',
  ): Promise<{ items: ParsedMealItem[]; model?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/analyze-meal-photo`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ imageBase64, mimeType }),
      });
      if (!res.ok) {
        return { items: [], error: `Vision failed (${res.status})` };
      }
      const data = (await res.json()) as { items?: ParsedMealItem[]; model?: string };
      return { items: Array.isArray(data.items) ? data.items : [], model: data.model };
    } catch {
      return { items: [], error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.` };
    }
  },

  async parsePlanPdf(
    pdfBase64: string,
    language: SarvamLanguageCode = 'en-IN',
  ): Promise<{ status: string; markdown: string; jobId?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/parse-plan-pdf`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({ pdfBase64, language }),
      });
      if (!res.ok) {
        return { status: 'error', markdown: '', error: `DocAI failed (${res.status})` };
      }
      const data = (await res.json()) as {
        status?: string;
        jobId?: string;
        results?: { documents?: { pages?: { markdown?: string; content?: string }[] }[] };
      };
      const pages = data.results?.documents?.[0]?.pages ?? [];
      const md = pages
        .map((p) => p.markdown ?? p.content ?? '')
        .filter(Boolean)
        .join('\n\n');
      return {
        status: data.status ?? 'completed',
        markdown: md,
        jobId: data.jobId,
      };
    } catch {
      return {
        status: 'error',
        markdown: '',
        error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.`,
      };
    }
  },

  async generateVoiceClonePepTalk(input: {
    consent: boolean;
    refAudioUri?: string | null;
    voiceId?: string;
    summaryText: string;
    language: SarvamLanguageCode;
  }): Promise<{
    voiceId?: string;
    pepTalk?: string;
    audioBase64?: string;
    error?: string;
  }> {
    let refAudioBase64: string | undefined;
    let refMimeType: string | undefined;
    if (!input.voiceId && input.refAudioUri) {
      const enc = await blobUriToBase64(input.refAudioUri);
      if (enc) {
        refAudioBase64 = enc.base64;
        refMimeType = enc.mimeType;
      }
    }
    try {
      const res = await fetch(`${API_BASE_URL}/ai/voice-clone/peptalk`, {
        method: 'POST',
        headers: await getAiHeaders(),
        body: JSON.stringify({
          consent: input.consent,
          refAudioBase64,
          refMimeType,
          voiceId: input.voiceId,
          summaryText: input.summaryText,
          language: input.language,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        return { error: `Voice clone failed (${res.status}): ${body}` };
      }
      const data = (await res.json()) as {
        voiceId?: string;
        pepTalk?: string;
        audioBase64?: string;
      };
      return data;
    } catch {
      return { error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.` };
    }
  },

  async deleteClonedVoice(voiceId: string): Promise<{ deleted: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/voice-clone/${encodeURIComponent(voiceId)}`, {
        method: 'DELETE',
        headers: await getAiHeaders(),
      });
      if (!res.ok) return { deleted: false, error: `Delete failed (${res.status})` };
      return { deleted: true };
    } catch {
      return { deleted: false, error: `Cannot reach Sarvam AI server at ${API_BASE_URL}.` };
    }
  },
};
