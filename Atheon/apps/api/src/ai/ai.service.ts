import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SarvamAIClient } from 'sarvamai';

export type CoachContextPayload = {
  goalName?: string;
  kcalTarget?: number;
  kcalConsumed?: number;
  proteinTarget?: number;
  proteinConsumed?: number;
  steps?: number;
  stepGoal?: number;
  waterL?: number;
  waterGoalL?: number;
  sleepHours?: number;
  readiness?: number;
  totalVolumeKg?: number;
  sessionsCount?: number;
};

export type ParsedMealItem = {
  name: string;
  serving: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

@Injectable()
export class AiService {
  private readonly client: SarvamAIClient | null;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('SARVAM_API_KEY');
    this.client = apiKey
      ? new SarvamAIClient({ apiSubscriptionKey: apiKey })
      : null;
  }

  private requireClient(): SarvamAIClient {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'SARVAM_API_KEY is not configured on the API server.',
      );
    }
    return this.client;
  }

  health() {
    return {
      configured: Boolean(this.client),
      chatModel: 'sarvam-105b-conversations',
      sttModel: 'saaras:v4',
    };
  }

  async chat(prompt: string, context?: CoachContextPayload) {
    const client = this.requireClient();

    const statsLine = context
      ? `User live data — Goal: ${context.goalName ?? 'General'}, Calories: ${context.kcalConsumed ?? 0}/${context.kcalTarget ?? 2400} kcal, Protein: ${context.proteinConsumed ?? 0}/${context.proteinTarget ?? 150} g, Steps: ${context.steps ?? 0}/${context.stepGoal ?? 10000}, Water: ${context.waterL ?? 0}/${context.waterGoalL ?? 3} L, Sleep: ${context.sleepHours ?? 0} h, Readiness: ${context.readiness ?? 0}%, Weekly volume: ${context.totalVolumeKg ?? 0} kg, Sessions: ${context.sessionsCount ?? 0}.`
      : 'No live user metrics provided.';

    const response = await client.chat.completions({
      model: 'sarvam-105b-conversations',
      messages: [
        {
          role: 'system',
          content: `You are ATEHON Coach, a concise, encouraging, practical fitness and Indian nutrition companion. Use the user's live data below to answer accurately. Never give medical diagnoses. Keep replies short (2–4 sentences max).\n${statsLine}`,
        },
        { role: 'user', content: prompt },
      ],
      max_tokens: 280,
      temperature: 0.6,
    });

    const reply =
      response.choices?.[0]?.message?.content?.trim() ||
      'I could not generate a reply right now. Please try again.';

    return {
      reply,
      toolLabel: 'sarvam-105b-conversations · live',
      provider: 'sarvam-backend' as const,
    };
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    language: 'en-IN' | 'hi-IN' | 'unknown' = 'unknown',
  ) {
    const client = this.requireClient();

    const cleanBase64 = audioBase64.includes(',')
      ? audioBase64.split(',')[1] ?? ''
      : audioBase64;
    const buffer = Buffer.from(cleanBase64, 'base64');

    let ext = 'webm';
    let cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
      ext = 'm4a';
      cleanMime = 'audio/mp4';
    } else if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'RIFF') {
      ext = 'wav';
      cleanMime = 'audio/wav';
    } else if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS') {
      ext = 'ogg';
      cleanMime = 'audio/ogg';
    } else if (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      ext = 'webm';
      cleanMime = 'audio/webm';
    } else if (cleanMime.includes('mp4') || cleanMime.includes('m4a') || cleanMime.includes('aac')) {
      ext = 'm4a';
      cleanMime = 'audio/mp4';
    } else if (cleanMime.includes('wav')) {
      ext = 'wav';
      cleanMime = 'audio/wav';
    } else if (cleanMime.includes('ogg')) {
      ext = 'ogg';
      cleanMime = 'audio/ogg';
    } else {
      ext = 'webm';
      cleanMime = 'audio/webm';
    }

    const file = new File([buffer], `recording.${ext}`, { type: cleanMime });

    const res = await client.speechToText.transcribe({
      file,
      model: 'saaras:v4',
      language_code: language,
    });

    return {
      transcript: res.transcript ?? '',
      languageCode: res.language_code ?? language,
      provider: 'sarvam-backend' as const,
    };
  }

  async parseMeal(transcript: string): Promise<{
    items: ParsedMealItem[];
    provider: 'sarvam-backend';
  }> {
    const client = this.requireClient();

    const response = await client.chat.completions({
      model: 'sarvam-105b-conversations',
      messages: [
        {
          role: 'system',
          content:
            'Extract food items from the user meal description. Return ONLY a raw JSON array (no markdown fences) where each object has keys: name (string), serving (string), kcal (integer), p (integer protein grams), c (integer carb grams), f (integer fat grams). Use accurate Indian nutrition estimates.',
        },
        { role: 'user', content: transcript },
      ],
      max_tokens: 400,
      temperature: 0.2,
    });

    const raw = response.choices?.[0]?.message?.content?.trim() ?? '[]';
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    let items: ParsedMealItem[] = [];
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as unknown[];
        items = parsed
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((x) => ({
            name: String(x.name ?? 'Food item'),
            serving: String(x.serving ?? '1 serving'),
            kcal: Math.max(0, Math.round(Number(x.kcal) || 0)),
            p: Math.max(0, Math.round(Number(x.p) || 0)),
            c: Math.max(0, Math.round(Number(x.c) || 0)),
            f: Math.max(0, Math.round(Number(x.f) || 0)),
          }));
      } catch {
        items = [];
      }
    }

    return { items, provider: 'sarvam-backend' };
  }
}
