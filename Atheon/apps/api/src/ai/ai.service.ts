import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SarvamAIClient } from 'sarvamai';

import type { ReportsService } from '../reports/reports.service.js';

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

  async chat(
    prompt: string,
    summary?: Awaited<ReturnType<ReportsService['weekly']>>,
    history: { role: string; content: string }[] = [],
  ) {
    const client = this.requireClient();

    const statsLine = summary
      ? `Verified seven-day summary: ${JSON.stringify(summary)}`
      : 'No personal records were shared. Do not assume personal metrics.';

    const response = await providerResult(
      client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `You are Atheon Coach. Answer in the user's language. Use only the supplied records for statements about personal progress. Missing logs are not evidence of inactivity. Do not diagnose medical conditions or claim to save anything.\n${statsLine}`,
          },
          ...history
            .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
            .map((m) => ({
              role:
                m.role === 'USER' ? ('user' as const) : ('assistant' as const),
              content: m.content,
            })),
          { role: 'user', content: prompt },
        ],
        max_tokens: 280,
        temperature: 0.6,
      }),
    );

    const reply = response.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new BadGatewayException('Coach returned no reply.');

    return {
      reply,
      toolLabel: 'sarvam-105b-conversations · live',
      provider: 'sarvam-backend' as const,
    };
  }

  async speak(text: string, language: 'en-IN' | 'hi-IN' = 'en-IN') {
    const response = await providerResult(
      this.requireClient().textToSpeech.convert({
        text,
        language_code: language,
        model: 'bulbul:v3',
        output_audio_codec: 'wav',
      }),
    );
    const audioBase64 = response.audios?.[0];
    if (!audioBase64)
      throw new BadGatewayException('Speech synthesis returned no audio.');
    return {
      audioBase64,
      mimeType: 'audio/wav',
      language,
      provider: 'sarvam-backend',
    };
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    language: 'en-IN' | 'hi-IN' | 'unknown' = 'unknown',
  ) {
    const client = this.requireClient();

    const cleanBase64 = audioBase64.includes(',')
      ? (audioBase64.split(',')[1] ?? '')
      : audioBase64;
    if (
      !cleanBase64 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64) ||
      cleanBase64.length % 4 !== 0
    ) {
      throw new BadRequestException(
        'audioBase64 must contain a base64 recording.',
      );
    }
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length > 5 * 1024 * 1024)
      throw new BadRequestException('Recording exceeds 5 MiB.');

    let ext = 'webm';
    let cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (
      buffer.length >= 12 &&
      buffer.subarray(4, 8).toString('ascii') === 'ftyp'
    ) {
      ext = 'm4a';
      cleanMime = 'audio/mp4';
    } else if (
      buffer.length >= 4 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    ) {
      ext = 'wav';
      cleanMime = 'audio/wav';
    } else if (
      buffer.length >= 4 &&
      buffer.subarray(0, 4).toString('ascii') === 'OggS'
    ) {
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
    } else if (
      cleanMime.includes('mp4') ||
      cleanMime.includes('m4a') ||
      cleanMime.includes('aac')
    ) {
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

    const res = await providerResult(
      client.speechToText.transcribe({
        file,
        model: 'saaras:v4',
        language_code: language,
      }),
    );

    return {
      transcript: res.transcript ?? '',
      languageCode: res.language_code ?? language,
      provider: 'sarvam-backend' as const,
    };
  }

  private async parseItems(
    transcript: string,
    instruction: string,
  ): Promise<Record<string, unknown>[]> {
    const client = this.requireClient();

    const response = await providerResult(
      client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `Extract only items mentioned in the transcript. ${instruction} Return only a JSON array without markdown; return [] if no matching items.`,
          },
          { role: 'user', content: transcript },
        ],
        max_tokens: 400,
        temperature: 0.2,
      }),
    );

    const raw = response.choices?.[0]?.message?.content?.trim() ?? '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadGatewayException('Coach returned malformed JSON.');
    }
    if (
      !Array.isArray(parsed) ||
      parsed.length > 50 ||
      !parsed.every((x) => x && typeof x === 'object' && !Array.isArray(x))
    ) {
      throw new BadGatewayException('Coach returned an invalid item list.');
    }
    return parsed;
  }

  async parseMeal(transcript: string) {
    const rows = await this.parseItems(
      transcript,
      'For each food estimate name, serving (strings), kcal, p, c and f (nonnegative numbers, macros in grams).',
    );
    const items: ParsedMealItem[] = rows.map(
      ({ name, serving, kcal, p, c, f }) => {
        if (
          !shortText(name) ||
          !shortText(serving) ||
          !amount(kcal) ||
          !amount(p) ||
          !amount(c) ||
          !amount(f)
        ) {
          throw new BadGatewayException(
            'Coach returned invalid nutrition estimates.',
          );
        }
        return { name, serving, kcal, p, c, f };
      },
    );
    return {
      items,
      estimated: true,
      requiresConfirmation: true,
      provider: 'sarvam-backend',
    };
  }

  async parseWorkout(transcript: string) {
    const rows = await this.parseItems(
      transcript,
      'One row per reported strength set: exercise (string), reps (positive integer), weightKg (number or null for unspecified). Do not infer missing weights.',
    );
    const sets = rows.map(({ exercise, reps, weightKg }) => {
      if (
        !shortText(exercise) ||
        !amount(reps) ||
        !Number.isInteger(reps) ||
        reps < 1 ||
        !(weightKg === null || amount(weightKg))
      ) {
        throw new BadGatewayException('Coach returned an invalid workout set.');
      }
      return { exercise, reps, weightKg };
    });
    return { sets, requiresConfirmation: true, provider: 'sarvam-backend' };
  }
}

function shortText(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= 200;
}

function amount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100000
  );
}

// SDK errors can carry request metadata. Do not expose or log the original error.
async function providerResult<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch {
    throw new BadGatewayException(
      'The AI provider could not complete this request.',
    );
  }
}
