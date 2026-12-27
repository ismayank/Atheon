import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SarvamAIClient } from 'sarvamai';

import type { ReportsService } from '../reports/reports.service.js';
import type {
  CoachContextDto,
  SarvamLanguageCode,
  TodaysCallDto,
} from './ai.dto.js';

const LANGUAGE_NAMES: Record<SarvamLanguageCode, string> = {
  'en-IN': 'English',
  'hi-IN': 'Hindi',
  'ta-IN': 'Tamil',
  'te-IN': 'Telugu',
  'kn-IN': 'Kannada',
  'bn-IN': 'Bengali',
  'mr-IN': 'Marathi',
  'gu-IN': 'Gujarati',
  'ml-IN': 'Malayalam',
  'pa-IN': 'Punjabi',
  'od-IN': 'Odia',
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
      ttsModel: 'bulbul:v3',
      translateModels: ['mayura:v1', 'sarvam-translate:v1'],
      decisionModel: 'sarvam-prism',
      dictateModel: 'dictate-v1-2026-11-11',
      visionModel: 'gemma4',
      docAiModel: 'sarvam-vision-v1',
      voiceCloningAvailable: true,
    };
  }

  async chat(
    prompt: string,
    summary?: Awaited<ReturnType<ReportsService['weekly']>>,
    history: { role: string; content: string }[] = [],
    language: SarvamLanguageCode = 'en-IN',
    context?: CoachContextDto,
  ) {
    const client = this.requireClient();
    const langName = LANGUAGE_NAMES[language] ?? 'English';

    const statsLine = summary
      ? `Verified seven-day summary: ${JSON.stringify(summary)}`
      : context
        ? `User's current daily snapshot (may include sample/local entries): ${JSON.stringify(context)}`
        : 'No personal records were shared. Do not assume personal metrics.';

    const response = await providerResult(
      client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `You are Atheon Coach. Answer in ${langName} (${language}). Use only the supplied records for statements about personal progress. Missing logs are not evidence of inactivity. Do not diagnose medical conditions or claim to save anything.\n${statsLine}`,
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
      language,
      toolLabel: `sarvam-105b-conversations · ${language}`,
      provider: 'sarvam-backend' as const,
    };
  }

  async speak(text: string, language: SarvamLanguageCode = 'en-IN') {
    const response = await providerResult(
      this.requireClient().textToSpeech.convert({
        text,
        language_code: language,
        model: 'bulbul:v3',
        speaker: 'shubh',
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
      model: 'bulbul:v3',
      provider: 'sarvam-backend',
    };
  }

  async translate(
    text: string,
    targetLanguage: SarvamLanguageCode,
    sourceLanguage: SarvamLanguageCode | 'auto' = 'en-IN',
    model: 'mayura:v1' | 'sarvam-translate:v1' = 'mayura:v1',
  ) {
    if (sourceLanguage === targetLanguage) {
      return {
        translatedText: text,
        sourceLanguage,
        targetLanguage,
        model,
        provider: 'sarvam-backend' as const,
      };
    }

    const client = this.requireClient();
    const maxLen = model === 'sarvam-translate:v1' ? 2000 : 1000;
    const response = await providerResult(
      client.text.translate({
        input: text.slice(0, maxLen),
        source_language_code: sourceLanguage,
        target_language_code: targetLanguage,
        model,
        mode: model === 'sarvam-translate:v1' ? 'formal' : 'modern-colloquial',
      }),
    );

    return {
      translatedText: response.translated_text ?? '',
      sourceLanguage: response.source_language_code ?? sourceLanguage,
      targetLanguage,
      model,
      provider: 'sarvam-backend' as const,
    };
  }

  async todaysCall(input: TodaysCallDto) {
    const language = input.language ?? 'en-IN';
    const langName = LANGUAGE_NAMES[language] ?? 'English';
    const feeling = input.feeling ?? 'Okay';
    const isSampleData = Boolean(input.isSampleData);

    const state = {
      feeling,
      sleep_hours:
        typeof input.sleepHours === 'number' && Number.isFinite(input.sleepHours)
          ? input.sleepHours
          : null,
      recent_training: input.recentTraining
        ? {
            sessions_last_7d: Math.round(input.recentTraining.sessionsCount ?? 0),
            today_volume_kg: Math.round(input.recentTraining.todayVolumeKg ?? 0),
          }
        : null,
      steps_today: Math.round(input.steps),
      step_goal: Math.round(input.stepGoal ?? 10000),
      water_liters: input.waterL,
      water_goal_liters: input.waterGoalL ?? 3,
      protein_grams: Math.round(input.proteinConsumed),
      protein_goal_grams: Math.round(input.proteinTarget ?? 150),
    };

    // Safety rule enforced in code: Pain ALWAYS returns Rest.
    if (feeling === 'Pain') {
      const reason =
        'You reported pain, so rest today and avoid loading the affected area until it settles.';
      const actions = {
        train:
          'Skip heavy training today. Rest the painful area and see a doctor or physiotherapist if pain persists or worsens.',
        eat: 'Keep hitting your protein target to support tissue recovery.',
        drink: 'Stay hydrated throughout the day with water or electrolytes.',
      };
      return {
        decision: 'Rest',
        confidence: 1,
        probabilities: { 'Go hard': 0, 'Keep it light': 0, Rest: 1 },
        energyLevel: 1,
        reason,
        actions,
        explanation: reason,
        inputs: state,
        painOverride: true,
        isSampleData,
        model: 'safety-override',
        explainerModel: 'safety-rule',
        language,
        generatedAt: new Date().toISOString(),
        provider: 'sarvam-backend' as const,
      };
    }

    const client = this.requireClient();

    const prismRes = await providerResult(
      client.decisions.create({
        model: 'sarvam-prism',
        state,
        questions: {
          call: {
            type: 'choice',
            instructions:
              'Based on the athlete feeling, sleep, recent training, steps, hydration, and protein, what should their training call be today?',
            criteria: {
              'Go hard':
                'Feels Fresh or Okay with good sleep (7h+), solid hydration and protein intake. Ready to push intensity or progressive overload.',
              'Keep it light':
                'Moderate recovery, slightly short sleep/water/protein, or feeling Sore. Reduce intensity and focus on technique or light movement.',
              Rest: 'Poor sleep (<6h), high fatigue, or very low fuel/hydration. Prioritize recovery, gentle walking, and sleep.',
            },
          },
          readiness: {
            type: 'score',
            instructions: 'Rate overall readiness for training today.',
            criteria: ['Depleted', 'Low', 'Moderate', 'Ready', 'Peak'],
          },
        },
      }),
    );

    const callAnswer = prismRes.answers?.call as
      | { top_option?: string; confidence?: number; probabilities?: Record<string, number> }
      | undefined;
    const readinessAnswer = prismRes.answers?.readiness as
      | { top_option?: string }
      | undefined;

    const decision = callAnswer?.top_option ?? 'Keep it light';
    const confidence = Number(callAnswer?.confidence ?? 0);
    const probabilities = callAnswer?.probabilities ?? {};
    const energyLevel = Number(readinessAnswer?.top_option ?? 2) + 1;

    const explainRes = await providerResult(
      client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content:
              `You are Atheon Coach. Write directly to the athlete in ${langName} (${language}) using "you". ` +
              `Return ONLY strict JSON with no markdown: {"reason":"one short sentence","actions":{"train":"one short tip","eat":"one short tip","drink":"one short tip"}}. ` +
              `Explain why today's call is "${decision}". Only reference values present in the JSON below; never invent missing numbers or give medical diagnoses.`,
          },
          {
            role: 'user',
            content: JSON.stringify({
              decision,
              confidencePct: Math.round(confidence * 100),
              energyLevel: `${energyLevel}/5`,
              metrics: state,
            }),
          },
        ],
        max_tokens: 220,
        temperature: 0.3,
      }),
    );

    const raw = explainRes.choices?.[0]?.message?.content?.trim() ?? '';
    let reason = `Today's call is ${decision} based on your feeling and daily metrics.`;
    let actions = {
      train:
        decision === 'Go hard'
          ? 'Follow your planned workout and push quality working sets.'
          : decision === 'Rest'
            ? 'Take a full rest day with light stretching or an easy walk.'
            : 'Keep intensity moderate and focus on clean form.',
      eat: 'Aim for a balanced protein-rich meal around your target.',
      drink: 'Keep sipping water toward your daily hydration goal.',
    };
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as {
          reason?: string;
          actions?: { train?: string; eat?: string; drink?: string };
        };
        if (typeof parsed.reason === 'string' && parsed.reason.trim()) {
          reason = parsed.reason.trim();
        }
        if (parsed.actions) {
          actions = {
            train: parsed.actions.train?.trim() || actions.train,
            eat: parsed.actions.eat?.trim() || actions.eat,
            drink: parsed.actions.drink?.trim() || actions.drink,
          };
        }
      } catch {
        // Keep safe defaults
      }
    } else if (raw) {
      reason = raw;
    }

    return {
      decision,
      confidence,
      probabilities,
      energyLevel,
      reason,
      actions,
      explanation: reason,
      inputs: state,
      painOverride: false,
      isSampleData,
      model: 'sarvam-prism',
      explainerModel: 'sarvam-105b-conversations',
      language,
      generatedAt: new Date().toISOString(),
      provider: 'sarvam-backend' as const,
    };
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    language: SarvamLanguageCode | 'unknown' = 'unknown',
  ) {
    const client = this.requireClient();

    const file = this.recordingFile(audioBase64, mimeType);
    const res = await providerResult(client.speechToText.transcribe({
      file, model: 'saaras:v4', language_code: language,
    }));
    return { transcript: res.transcript ?? '', languageCode: res.language_code ?? language, provider: 'sarvam-backend' as const };
  }

  private recordingFile(audioBase64: string, mimeType: string) {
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

    return new File([buffer], `recording.${ext}`, { type: cleanMime });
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

  async dictateWorkout(
    audioBase64: string,
    mimeType = 'audio/mp4',
    language: SarvamLanguageCode = 'en-IN',
  ) {
    const client = this.requireClient();
    const clean = audioBase64.includes(',')
      ? (audioBase64.split(',')[1] ?? '')
      : audioBase64;
    const buffer = Buffer.from(clean, 'base64');
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      throw new BadRequestException('Audio must be between 1 byte and 5 MiB.');
    }
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase() || 'audio/mp4';
    const ext = cleanMime.includes('wav') ? 'wav' : cleanMime.includes('webm') ? 'webm' : 'm4a';
    const file = new File([buffer], `workout.${ext}`, { type: cleanMime });
    const dictateLang = (language === 'od-IN' ? 'or-IN' : language) as Parameters<
      typeof client.dictate.transcribe
    >[0]['language_code'];
    const out = await providerResult(
      client.dictate.transcribe({
        file,
        language_code: dictateLang,
        mode: 'codemix',
        output_rules:
          'Return ONLY a JSON array of strength sets: [{"exercise": string, "reps": integer, "weightKg": number | null}]. Use null if weight was not spoken. Return [] if no sets were mentioned.',
      }),
    );
    let sets: { exercise: string; reps: number; weightKg: number | null }[] = [];
    const outputObj = out.output as string | { text?: string } | null | undefined;
    const rawOut =
      typeof outputObj === 'string'
        ? outputObj
        : typeof outputObj?.text === 'string'
          ? outputObj.text
          : '';
    const match = rawOut.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as Record<string, unknown>[];
        if (Array.isArray(parsed)) {
          sets = parsed.map((s) => ({
            exercise: String(s.exercise ?? 'Exercise'),
            reps: Math.max(1, Math.round(Number(s.reps) || 1)),
            weightKg:
              s.weightKg === null || s.weightKg === undefined
                ? null
                : Math.max(0, Number(s.weightKg) || 0),
          }));
        }
      } catch {
        sets = [];
      }
    }
    return {
      transcript: out.transcript ?? '',
      text: out.text ?? out.transcript ?? '',
      sets,
      model: out.model ?? 'dictate-v1',
      provider: 'sarvam-backend' as const,
    };
  }

  async analyzeMealPhoto(imageBase64: string, mimeType = 'image/jpeg') {
    const apiKey = this.config.get<string>('SARVAM_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'SARVAM_API_KEY is not configured on the API server.',
      );
    }
    const dataUrl = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:${mimeType.split(';')[0].trim() || 'image/jpeg'};base64,${imageBase64}`;
    if (!dataUrl.includes(',') || dataUrl.length < 40) {
      throw new BadRequestException('Valid imageBase64 is required.');
    }
    const r = await providerResult(
      fetch('https://api.sarvam.ai/v2/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
        },
        body: JSON.stringify({
          model: 'gemma4',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Identify every food item visible in this meal/thali photo and estimate Indian nutrition macros. Return ONLY a raw JSON array (no markdown fences) where each object has keys: name (string), serving (string), kcal (integer), p (integer protein g), c (integer carb g), f (integer fat g).',
                },
                { type: 'image_url', image_url: { url: dataUrl } },
              ],
            },
          ],
          max_tokens: 500,
          temperature: 0.2,
        }),
      }),
    );
    if (!r.ok) {
      throw new BadGatewayException(`Token Factory vision failed (${r.status}).`);
    }
    const data = (await r.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? '[]';
    const match = raw.match(/\[[\s\S]*\]/);
    let items: ParsedMealItem[] = [];
    if (match) {
      const parsed = JSON.parse(match[0]) as Record<string, unknown>[];
      items = parsed.map((x) => ({
        name: String(x.name ?? 'Food item'),
        serving: String(x.serving ?? '1 serving'),
        kcal: Math.max(0, Math.round(Number(x.kcal) || 0)),
        p: Math.max(0, Math.round(Number(x.p) || 0)),
        c: Math.max(0, Math.round(Number(x.c) || 0)),
        f: Math.max(0, Math.round(Number(x.f) || 0)),
      }));
    }
    return {
      items,
      model: 'gemma4',
      estimated: true,
      requiresConfirmation: true,
      provider: 'sarvam-backend' as const,
    };
  }

  async parsePlanPdf(
    pdfBase64: string,
    language: SarvamLanguageCode = 'en-IN',
  ): Promise<{
    jobId: string;
    status: string;
    results: unknown;
    requiresConfirmation: boolean;
    model: string;
    provider: 'sarvam-backend';
  }> {
    const client = this.requireClient();
    const clean = pdfBase64.includes(',')
      ? (pdfBase64.split(',')[1] ?? '')
      : pdfBase64;
    const buffer = Buffer.from(clean, 'base64');
    if (buffer.length < 16 || buffer.length > 10 * 1024 * 1024 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new BadRequestException('Valid PDF (<=10 MiB) is required.');
    }
    const slot = await providerResult(
      client.docAi.createUploadUrl({ content_type: 'application/pdf' }),
    );
    const uploadRes = await providerResult(
      fetch(slot.url, {
        method: slot.method || 'PUT',
        headers: slot.headers || { 'Content-Type': 'application/pdf' },
        body: buffer,
      }),
    );
    if (!uploadRes.ok) {
      throw new BadGatewayException(`DocAI upload failed (${uploadRes.status}).`);
    }
    const job = await providerResult(
      client.docAi.parse({
        upload_ids: slot.upload_id,
        language,
        output_format: 'md',
        digital_text: true,
      }),
    );
    let status = job.status;
    for (let i = 0; i < 15; i += 1) {
      if (['completed', 'failed', 'rejected', 'partially_completed'].includes(status)) break;
      await new Promise((res) => setTimeout(res, 1500));
      const st = await providerResult(client.docAi.getStatus(job.job_id, {}));
      status = st.status;
    }
    if (status !== 'completed') {
      return {
        jobId: job.job_id,
        status,
        results: null,
        requiresConfirmation: true,
        model: 'sarvam-vision-v1',
        provider: 'sarvam-backend' as const,
      };
    }
    const results = await providerResult(client.docAi.getResults(job.job_id, { format: 'json' }));
    return {
      jobId: job.job_id,
      status,
      results,
      requiresConfirmation: true,
      model: 'sarvam-vision-v1',
      provider: 'sarvam-backend' as const,
    };
  }

  async enrollVoice(id: string, audio: string, mimeType = 'audio/mp4', language: SarvamLanguageCode = 'en-IN') {
    const file = this.recordingFile(audio, mimeType);
    const created = await pepTalkStep('voice enrollment', this.requireClient().voiceCloning.createVoice({
      name: `atheon-${id}`, language, file,
    }, { maxRetries: 0, timeoutInSeconds: 90 }));
    if (!created.data?.voice_id) throw new BadGatewayException('Voice enrollment returned no identifier.');
    return created.data.voice_id;
  }

  async findEnrollment(id: string) {
    const name = `atheon-${id}`;
    const page = await providerResult(this.requireClient().voiceCloning.listVoices({ search: name }));
    return page.data.voices.find(v => v.name === name)?.id;
  }

  async synthesizePepTalk(voiceId: string, summaryText?: string, language: SarvamLanguageCode = 'en-IN') {
    const client = this.requireClient();
    const langName = LANGUAGE_NAMES[language] ?? 'English';

    const scriptRes = await pepTalkStep('script generation',
      client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `Write a short, energetic, encouraging 2-sentence weekly fitness pep talk in ${langName} (${language}). Keep it under 280 characters.`,
          },
          {
            role: 'user',
            content: summaryText || 'Encourage the user without assuming any personal metrics.',
          },
        ],
        max_tokens: 140,
        temperature: 0.7,
      }),
    );
    const pepTalk = scriptRes.choices?.[0]?.message?.content?.trim().slice(0, 900);
    if (!pepTalk) throw new BadGatewayException('Pep talk script generation returned no text.');

    const audioRes = await pepTalkStep('audio synthesis',
      client.voiceCloning.convert({
        voice_id: voiceId,
        text: pepTalk,
        language_code: language,
        output_audio_codec: 'wav',
      }),
    );
    const audioBase64 = audioRes.audio_b64 || audioRes.audio;
    if (!audioBase64) throw new BadGatewayException('Pep talk audio synthesis returned no playable audio.');
    return {
      pepTalk,
      audioBase64,
      mimeType: 'audio/wav',
      language,
      provider: 'sarvam-backend' as const,
    };
  }

  async deleteClonedVoice(voiceId: string) {
    const client = this.requireClient();
    try {
      await client.voiceCloning.deleteVoice(voiceId);
    } catch (e) {
      if (e && typeof e === 'object' && 'statusCode' in e && e.statusCode === 404) return;
      throw new BadGatewayException('Could not confirm voice deletion at the provider. Please retry.');
    }
  }
}

function shortText(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= 200;
}

async function pepTalkStep<T>(stage: string, request: Promise<T>): Promise<T> {
  try { return await request; }
  catch (e) {
    const status = e && typeof e === 'object' && 'statusCode' in e ? e.statusCode : undefined;
    if (stage === 'voice enrollment' && (status === 400 || status === 422)) {
      throw new BadRequestException('Voice enrollment rejected the clip. Record 10-15 seconds of clear, continuous speech in a quiet place.');
    }
    if (status === 401 || status === 403) throw new ServiceUnavailableException(`Sarvam denied ${stage}. Check API access and subscription limits.`);
    if (status === 429) throw new ServiceUnavailableException(`Sarvam rate-limited ${stage}. Try again later.`);
    throw new BadGatewayException(`Sarvam could not complete ${stage}. Try again later.`);
  }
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
