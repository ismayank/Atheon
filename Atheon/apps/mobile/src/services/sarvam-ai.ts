import { Platform } from 'react-native';
import { API_BASE_URL } from '@/services/api-hooks';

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
    language: 'en-IN' | 'hi-IN' = 'en-IN',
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
        headers: { 'Content-Type': 'application/json' },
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
    provider: 'sarvam-backend' | 'mock';
  }> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/parse-meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      });
      if (res.ok) {
        const data = (await res.json()) as { items?: ParsedMealItem[] };
        if (Array.isArray(data.items) && data.items.length > 0) {
          return { items: data.items, provider: 'sarvam-backend' };
        }
      }
    } catch {
      // Fall through to empty (caller keeps default sample items)
    }
    return { items: [], provider: 'mock' };
  },

  async speakText(text: string, language: 'en-IN' | 'hi-IN' = 'en-IN') {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = language;
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
        return { spoke: true, provider: 'browser-tts' as const };
      } catch {
        return { spoke: false, provider: 'none' as const };
      }
    }
    return { spoke: false, provider: 'none' as const };
  },

  async chatWithCoach(
    prompt: string,
    ctx: CoachContextSnapshot,
  ): Promise<CoachReply> {
    try {
      const res = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, context: ctx }),
      });
      if (res.ok) {
        const data = (await res.json()) as { toolLabel?: string; reply?: string };
        if (data.reply) {
          return {
            toolLabel: data.toolLabel ?? 'sarvam-105b-conversations · live',
            reply: data.reply,
          };
        }
      }
    } catch {
      // Fall through to local fallback computed from live app state
    }

    const q = prompt.toLowerCase();
    const kcalLeft = Math.max(0, ctx.kcalTarget - ctx.kcalConsumed);
    const proteinLeft = Math.max(0, ctx.proteinTarget - ctx.proteinConsumed);
    const stepsLeft = Math.max(0, ctx.stepGoal - ctx.steps);

    await new Promise((r) => setTimeout(r, 260));

    if (q.includes('diet') || q.includes('meal') || q.includes('eat') || q.includes('food')) {
      return {
        toolLabel: `offline_fallback → ${kcalLeft} kcal left`,
        reply: `You have ${kcalLeft.toLocaleString('en-IN')} kcal and ${proteinLeft} g protein left today (${ctx.goalName}). Idea: 150 g paneer bhurji + 2 rotis (~460 kcal, 31 g protein).`,
      };
    }

    if (q.includes('protein') || q.includes('macro') || q.includes('calorie')) {
      return {
        toolLabel: `offline_fallback → ${ctx.kcalConsumed}/${ctx.kcalTarget} kcal`,
        reply: `Today: ${ctx.kcalConsumed.toLocaleString('en-IN')} / ${ctx.kcalTarget.toLocaleString('en-IN')} kcal and ${ctx.proteinConsumed} / ${ctx.proteinTarget} g protein.`,
      };
    }

    if (q.includes('step') || q.includes('walk')) {
      return {
        toolLabel: `offline_fallback → ${ctx.steps.toLocaleString('en-IN')} steps`,
        reply: `${ctx.steps.toLocaleString('en-IN')} steps logged (${stepsLeft.toLocaleString('en-IN')} to go).`,
      };
    }

    return {
      toolLabel: `offline_fallback → ${ctx.sessionsCount} sessions`,
      reply: `API server offline — live snapshot (${ctx.goalName}): ${ctx.kcalConsumed.toLocaleString('en-IN')} kcal · ${ctx.proteinConsumed}g protein · ${ctx.steps.toLocaleString('en-IN')} steps · ${ctx.readiness}% readiness.`,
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
};
