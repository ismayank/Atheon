import 'dotenv/config';
import http from 'node:http';
import { SarvamAIClient } from 'sarvamai';

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  console.error('SARVAM_API_KEY is missing from .env');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

const SUPPORTED_LANGUAGES = [
  'en-IN',
  'hi-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'bn-IN',
  'mr-IN',
  'gu-IN',
  'ml-IN',
  'pa-IN',
  'od-IN',
];

const LANGUAGE_NAMES = {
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

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateBuckets = new Map();

function checkRateLimit(req, res) {
  const ip =
    String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.writeHead(429, {
      'Content-Type': 'application/json',
      'Retry-After': String(retryAfter),
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        message: 'Too many requests. Please wait a moment and try again.',
        retryAfterSec: retryAfter,
      }),
    );
    return false;
  }
  bucket.count += 1;
  return true;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 20 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    return res.end();
  }

  const url = (req.url ?? '').split('?')[0];

  if (!checkRateLimit(req, res)) return;

  try {
    if (req.method === 'GET' && url === '/api/v1/ai/health') {
      return sendJson(res, 200, {
        configured: true,
        mode: 'standalone-ai-dev-server',
        chatModel: 'sarvam-105b-conversations',
        sttModel: 'saaras:v4',
        ttsModel: 'bulbul:v3',
        translateModels: ['mayura:v1', 'sarvam-translate:v1'],
        decisionModel: 'sarvam-prism',
        dictateModel: 'dictate-v1-2026-11-11',
        visionModel: 'gemma4',
        docAiModel: 'sarvam-vision-v1',
        voiceCloningAvailable: true,
        supportedLanguages: SUPPORTED_LANGUAGES,
        rateLimit: { max: RATE_LIMIT_MAX, windowMs: RATE_WINDOW_MS },
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/chat') {
      const { prompt = '', context, language = 'en-IN' } = await readJson(req);
      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const langName = LANGUAGE_NAMES[langCode] ?? 'English';
      const statsLine = context
        ? `User live data — Goal: ${context.goalName ?? 'General'}, Calories: ${context.kcalConsumed ?? 0}/${context.kcalTarget ?? 2400} kcal, Protein: ${context.proteinConsumed ?? 0}/${context.proteinTarget ?? 150} g, Steps: ${context.steps ?? 0}/${context.stepGoal ?? 10000}, Water: ${context.waterL ?? 0}/${context.waterGoalL ?? 3} L, Sleep: ${context.sleepHours ?? 0} h, Readiness: ${context.readiness ?? 0}%, Weekly volume: ${context.totalVolumeKg ?? 0} kg, Sessions: ${context.sessionsCount ?? 0}.`
        : 'No live user metrics provided.';

      const response = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `You are ATEHON Coach, a concise, practical fitness and Indian nutrition companion. Answer in ${langName} (${langCode}). Use the user's live data below. Never give medical diagnoses. Keep replies short (2–4 sentences).\n${statsLine}`,
          },
          { role: 'user', content: String(prompt) },
        ],
        max_tokens: 280,
        temperature: 0.6,
      });

      const reply =
        response.choices?.[0]?.message?.content?.trim() ||
        'I could not generate a reply right now.';
      return sendJson(res, 200, {
        reply,
        language: langCode,
        toolLabel: `sarvam-105b-conversations · ${langCode}`,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/text-to-speech') {
      const { text = '', language = 'en-IN' } = await readJson(req);
      const trimmed = String(text).trim();
      if (!trimmed) {
        return sendJson(res, 400, { message: 'text is required' });
      }
      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const response = await client.textToSpeech.convert({
        text: trimmed.slice(0, 2500),
        language_code: langCode,
        model: 'bulbul:v3',
        speaker: 'shubh',
        output_audio_codec: 'wav',
      });
      const audioBase64 = response.audios?.[0];
      if (!audioBase64) {
        return sendJson(res, 502, { message: 'Bulbul returned no audio.' });
      }
      return sendJson(res, 200, {
        audioBase64,
        mimeType: 'audio/wav',
        language: langCode,
        model: 'bulbul:v3',
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/translate') {
      const {
        text = '',
        sourceLanguage = 'en-IN',
        targetLanguage = 'hi-IN',
        model = 'mayura:v1',
      } = await readJson(req);
      const trimmed = String(text).trim();
      if (!trimmed) {
        return sendJson(res, 400, { message: 'text is required' });
      }
      const target = SUPPORTED_LANGUAGES.includes(targetLanguage) ? targetLanguage : 'hi-IN';
      const source =
        sourceLanguage === 'auto' || SUPPORTED_LANGUAGES.includes(sourceLanguage)
          ? sourceLanguage
          : 'en-IN';
      const translateModel =
        model === 'sarvam-translate:v1' ? 'sarvam-translate:v1' : 'mayura:v1';

      if (source === target) {
        return sendJson(res, 200, {
          translatedText: trimmed,
          sourceLanguage: source,
          targetLanguage: target,
          model: translateModel,
          provider: 'sarvam-backend',
        });
      }

      const maxLen = translateModel === 'sarvam-translate:v1' ? 2000 : 1000;
      const response = await client.text.translate({
        input: trimmed.slice(0, maxLen),
        source_language_code: source,
        target_language_code: target,
        model: translateModel,
        mode: translateModel === 'sarvam-translate:v1' ? 'formal' : 'modern-colloquial',
      });

      return sendJson(res, 200, {
        translatedText: response.translated_text ?? '',
        sourceLanguage: response.source_language_code ?? source,
        targetLanguage: target,
        model: translateModel,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/todays-call') {
      const {
        feeling = '',
        sleepHours = null,
        recentTraining = null,
        steps = 0,
        stepGoal = 10000,
        waterL = 0,
        waterGoalL = 3,
        proteinConsumed = 0,
        proteinTarget = 150,
        soreness = 'Low',
        isSampleData = false,
        language = 'en-IN',
      } = await readJson(req);

      const VALID_FEELINGS = ['Fresh', 'Okay', 'Sore', 'Pain'];
      const cleanFeeling = VALID_FEELINGS.includes(feeling) ? feeling : '';
      if (!cleanFeeling) {
        return sendJson(res, 400, {
          error: 'Please pick how you feel first (Fresh, Okay, Sore, or Pain).',
        });
      }

      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const langName = LANGUAGE_NAMES[langCode] ?? 'English';

      const parsedSleep =
        sleepHours === null || sleepHours === undefined || sleepHours === ''
          ? null
          : Number(sleepHours);
      const parsedTraining =
        recentTraining && typeof recentTraining === 'object'
          ? {
              sessions_last_7d: Math.max(0, Math.round(Number(recentTraining.sessionsCount) || 0)),
              today_volume_kg: Math.max(0, Math.round(Number(recentTraining.todayVolumeKg) || 0)),
            }
          : null;

      const state = {
        feeling: cleanFeeling,
        sleep_hours: parsedSleep !== null && Number.isFinite(parsedSleep) ? parsedSleep : null,
        recent_training: parsedTraining,
        steps_today: Math.max(0, Math.round(Number(steps) || 0)),
        step_goal: Math.max(1, Math.round(Number(stepGoal) || 10000)),
        water_liters: Number(Number(waterL || 0).toFixed(2)),
        water_goal_liters: Math.max(0.5, Number(waterGoalL) || 3),
        protein_grams: Math.max(0, Math.round(Number(proteinConsumed) || 0)),
        protein_goal_grams: Math.max(1, Math.round(Number(proteinTarget) || 150)),
        soreness_level: cleanFeeling === 'Pain' ? 'Pain' : cleanFeeling === 'Sore' ? 'High' : String(soreness || 'Low'),
      };

      const isPain = cleanFeeling === 'Pain';
      let decision = 'Rest';
      let confidence = 1;
      let probabilities = { 'Go hard': 0, 'Keep it light': 0, Rest: 1 };
      let energyLevel = 1;

      if (!isPain) {
        const prismRes = await client.decisions.create({
          model: 'sarvam-prism',
          state,
          questions: {
            call: {
              type: 'choice',
              instructions:
                'Based on the athlete feeling, last night sleep, recent training, steps, water, and protein, what should their training call be today?',
              criteria: {
                'Go hard':
                  'Feels Fresh or Okay, strong sleep (7h+), solid hydration and protein intake. Ready to push intensity.',
                'Keep it light':
                  'Feels Okay or Sore, moderate recovery, or slightly low sleep/water/protein. Keep volume light and steady.',
                Rest:
                  'Feels Sore with poor sleep (<6h), very low fuel/water, or high fatigue. Prioritize recovery and sleep.',
              },
            },
            readiness: {
              type: 'score',
              instructions: 'Rate overall readiness for training today.',
              criteria: ['Depleted', 'Low', 'Moderate', 'Ready', 'Peak'],
            },
          },
        });

        const callAnswer = prismRes.answers?.call;
        const rawDecision = String(callAnswer?.top_option ?? 'Keep it light');
        decision = ['Go hard', 'Keep it light', 'Rest'].includes(rawDecision)
          ? rawDecision
          : 'Keep it light';
        confidence = Number(callAnswer?.confidence ?? 0);
        probabilities = callAnswer?.probabilities ?? {
          'Go hard': decision === 'Go hard' ? confidence : 0,
          'Keep it light': decision === 'Keep it light' ? confidence : 0,
          Rest: decision === 'Rest' ? confidence : 0,
        };
        const readinessAnswer = prismRes.answers?.readiness;
        energyLevel = Number(readinessAnswer?.top_option ?? 2) + 1;
      }

      const fallbackActions = isPain
        ? {
            reason:
              'You reported pain, so today is a Rest day to protect your body. If pain is sharp or lingers, see a doctor or physio.',
            train: 'Skip heavy training today. Rest and gentle breathing only.',
            eat: `Aim for steady meals toward your ${state.protein_goal_grams} g protein goal (${state.protein_grams} g logged).`,
            drink: `Keep sipping water toward ${state.water_goal_liters} L (${state.water_liters} L logged).`,
          }
        : decision === 'Go hard'
          ? {
              reason: `You feel ${cleanFeeling} with ${state.sleep_hours ?? 'unknown'}h sleep and ${state.protein_grams} g protein logged.`,
              train: 'Go ahead with your planned session and push top sets cleanly.',
              eat: `Cover the remaining ${Math.max(0, state.protein_goal_grams - state.protein_grams)} g protein today.`,
              drink: `Finish the remaining ${Math.max(0, state.water_goal_liters - state.water_liters).toFixed(1)} L of water.`,
            }
          : decision === 'Rest'
            ? {
                reason: `Based on feeling ${cleanFeeling} and your logged recovery metrics, a Rest day fits best.`,
                train: 'Take a rest day or light easy walk only.',
                eat: `Hit simple protein-rich meals (${state.protein_grams}/${state.protein_goal_grams} g logged).`,
                drink: `Keep up hydration (${state.water_liters}/${state.water_goal_liters} L logged).`,
              }
            : {
                reason: `You feel ${cleanFeeling}; keep intensity steady today without chasing max lifts.`,
                train: 'Keep it light — controlled technique sets or mobility.',
                eat: `Add protein toward ${state.protein_goal_grams} g (${state.protein_grams} g logged).`,
                drink: `Sip water toward ${state.water_goal_liters} L (${state.water_liters} L logged).`,
              };

      let reason = fallbackActions.reason;
      let actions = {
        train: fallbackActions.train,
        eat: fallbackActions.eat,
        drink: fallbackActions.drink,
      };

      try {
        const explainRes = await client.chat.completions({
          model: 'sarvam-105b-conversations',
          messages: [
            {
              role: 'system',
              content:
                `You are ATEHON Coach. Speak directly to the athlete as "you" (never "the user"). Reply in ${langName} (${langCode}) as strict JSON only with keys: "reason", "train", "eat", "drink". ` +
                `Rules: "reason" must be ONE short sentence referencing only the provided numbers (never invent missing data; if a value is null, say it is missing). ` +
                `"train", "eat", and "drink" must each be one short actionable line. ` +
                (isPain
                  ? 'The user reported PAIN. Decision MUST be Rest. Include clear safety advice to stop heavy loading and see a doctor or physio if pain is sharp or lingers. No medical diagnosis.'
                  : `Today's decision is "${decision}". Do not change it. No medical diagnosis.`),
            },
            {
              role: 'user',
              content: JSON.stringify({
                decision,
                painOverride: isPain,
                metrics: state,
              }),
            },
          ],
          max_tokens: 260,
          temperature: 0.25,
        });

        const raw = explainRes.choices?.[0]?.message?.content?.trim() || '';
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (typeof parsed.reason === 'string' && parsed.reason.trim()) {
            reason = parsed.reason.trim();
          }
          if (typeof parsed.train === 'string' && parsed.train.trim()) {
            actions.train = parsed.train.trim();
          }
          if (typeof parsed.eat === 'string' && parsed.eat.trim()) {
            actions.eat = parsed.eat.trim();
          }
          if (typeof parsed.drink === 'string' && parsed.drink.trim()) {
            actions.drink = parsed.drink.trim();
          }
        }
      } catch (err) {
        console.warn('[TODAYS-CALL] 105B JSON fallback:', err.message);
      }

      // Final hard safety invariant in code: Pain ALWAYS returns Rest with safety advice.
      if (isPain) {
        decision = 'Rest';
        confidence = 1;
        probabilities = { 'Go hard': 0, 'Keep it light': 0, Rest: 1 };
        const hasDoctorAdvice = /doctor|physio|डॉक्टर|மருத்து|వైద్య|ವೈದ್ಯ|ডাক্তার|डॉक्ट|ડોક્ટર|ഡോക്ട|ਡਾਕਟਰ|ଡାକ୍ତର/i.test(reason);
        if (!hasDoctorAdvice) {
          reason = `${reason} Stop heavy loading and see a doctor or physio if pain is sharp or lingers.`;
        }
      }

      const explanation = `${reason} Train: ${actions.train} Eat: ${actions.eat} Drink: ${actions.drink}`;

      return sendJson(res, 200, {
        decision,
        confidence,
        probabilities,
        energyLevel,
        reason,
        actions,
        explanation,
        inputs: state,
        painOverride: isPain,
        isSampleData: Boolean(isSampleData),
        model: isPain ? 'safety-rule' : 'sarvam-prism',
        explainerModel: 'sarvam-105b-conversations',
        language: langCode,
        generatedAt: new Date().toISOString(),
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/speech-to-text') {
      const {
        audioBase64 = '',
        mimeType = 'audio/webm',
        language = 'unknown',
      } = await readJson(req);

      const clean = String(audioBase64).includes(',')
        ? String(audioBase64).split(',')[1]
        : String(audioBase64);
      const buffer = Buffer.from(clean, 'base64');
      if (buffer.length < 100) {
        return sendJson(res, 400, {
          message: 'Recorded audio is empty or too short. Please speak for at least 1 second.',
        });
      }

      // Detect actual container format from magic bytes first
      let ext = 'webm';
      let cleanMime = String(mimeType).split(';')[0].trim().toLowerCase();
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
      console.log(
        `[STT] bytes=${buffer.length} detected=${ext} mime=${cleanMime} head=${buffer.subarray(0, 12).toString('hex')} lang=${language}`,
      );

      const out = await client.speechToText.transcribe({
        file,
        model: 'saaras:v4',
        language_code: language,
      });
      console.log(`[STT] transcript=${JSON.stringify(out.transcript ?? '')} langOut=${out.language_code ?? ''}`);

      return sendJson(res, 200, {
        transcript: out.transcript ?? '',
        languageCode: out.language_code ?? language,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/parse-meal') {
      const { transcript = '' } = await readJson(req);
      const trimmed = String(transcript).trim();
      if (!trimmed) {
        return sendJson(res, 400, { message: 'transcript is required', items: [] });
      }
      const response = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content:
              'Extract food items from the user meal description. Return ONLY a raw JSON array (no markdown fences) where each object has keys: name (string), serving (string), kcal (integer), p (integer protein grams), c (integer carb grams), f (integer fat grams). Use accurate Indian nutrition estimates.',
          },
          { role: 'user', content: trimmed },
        ],
        max_tokens: 800,
        temperature: 0.2,
      });

      const raw = response.choices?.[0]?.message?.content?.trim() ?? '[]';
      const match = raw.match(/\[[\s\S]*\]/);
      let items = [];
      if (match) {
        try {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed)) {
            items = parsed.map((x) => ({
              name: String(x.name ?? 'Food item'),
              serving: String(x.serving ?? '1 serving'),
              kcal: Math.max(0, Math.round(Number(x.kcal) || 0)),
              p: Math.max(0, Math.round(Number(x.p) || 0)),
              c: Math.max(0, Math.round(Number(x.c) || 0)),
              f: Math.max(0, Math.round(Number(x.f) || 0)),
            }));
          }
        } catch (parseErr) {
          console.error('[PARSE-MEAL] JSON parse error:', parseErr?.message, 'raw=', raw);
          return sendJson(res, 502, {
            message: 'Model returned malformed JSON while parsing meal.',
            items: [],
          });
        }
      }
      console.log(`[PARSE-MEAL] items=${items.length} transcript=${JSON.stringify(trimmed.slice(0, 120))}`);
      return sendJson(res, 200, { items, provider: 'sarvam-backend' });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/parse-workout') {
      const { transcript = '' } = await readJson(req);
      const trimmed = String(transcript).trim();
      if (!trimmed) {
        return sendJson(res, 400, { message: 'transcript is required', sets: [] });
      }
      const response = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content:
              'Extract only strength sets explicitly mentioned in the transcript. Return ONLY a raw JSON array (no markdown fences) where each object has keys: exercise (string), reps (positive integer), weightKg (number or null if not spoken). Return [] if no sets were mentioned.',
          },
          { role: 'user', content: trimmed },
        ],
        max_tokens: 400,
        temperature: 0.1,
      });
      const raw = response.choices?.[0]?.message?.content?.trim() ?? '[]';
      const match = raw.match(/\[[\s\S]*\]/);
      let sets = [];
      if (match) {
        try {
          const parsed = JSON.parse(match[0]);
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
      console.log(`[PARSE-WORKOUT] sets=${sets.length} transcript=${JSON.stringify(trimmed.slice(0, 120))}`);
      return sendJson(res, 200, { sets, requiresConfirmation: false, provider: 'sarvam-backend' });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/dictate-workout') {
      const { audioBase64 = '', mimeType = 'audio/mp4', language = 'en-IN' } = await readJson(req);
      const clean = String(audioBase64).includes(',')
        ? String(audioBase64).split(',')[1]
        : String(audioBase64);
      const buffer = Buffer.from(clean, 'base64');
      if (buffer.length < 100) {
        return sendJson(res, 400, {
          message: 'Recorded audio is empty or too short. Please speak for at least 1 second.',
        });
      }
      let ext = 'm4a';
      let cleanMime = String(mimeType).split(';')[0].trim().toLowerCase();
      if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
        ext = 'm4a'; cleanMime = 'audio/mp4';
      } else if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'RIFF') {
        ext = 'wav'; cleanMime = 'audio/wav';
      } else if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS') {
        ext = 'ogg'; cleanMime = 'audio/ogg';
      } else if (buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45) {
        ext = 'webm'; cleanMime = 'audio/webm';
      }
      const file = new File([buffer], `workout.${ext}`, { type: cleanMime });
      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const dictateLang = langCode === 'od-IN' ? 'or-IN' : langCode;
      const out = await client.dictate.transcribe({
        file,
        language_code: dictateLang,
        mode: 'codemix',
        output_rules:
          'Return ONLY a JSON array of strength sets: [{"exercise": string, "reps": integer, "weightKg": number | null}]. Use null if weight was not spoken. Return [] if no sets were mentioned.',
      });
      let sets = [];
      const rawOut = (
        typeof out.output === 'string'
          ? out.output
          : typeof out.output?.text === 'string'
            ? out.output.text
            : ''
      ).trim();
      const match = rawOut.match(/\[[\s\S]*\]/);
      if (match) {
        try {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed)) {
            sets = parsed.map((s) => ({
              exercise: String(s.exercise ?? 'Exercise'),
              reps: Math.max(1, Math.round(Number(s.reps) || 1)),
              weightKg: s.weightKg === null || s.weightKg === undefined ? null : Math.max(0, Number(s.weightKg) || 0),
            }));
          }
        } catch {
          sets = [];
        }
      }
      console.log(`[DICTATE] sets=${sets.length} transcript=${JSON.stringify(out.transcript ?? '')} rawOut=${JSON.stringify(rawOut.slice(0, 160))}`);
      return sendJson(res, 200, {
        transcript: out.transcript ?? '',
        text: out.text ?? out.transcript ?? '',
        sets,
        model: out.model ?? 'dictate-v1',
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/analyze-meal-photo') {
      const { imageBase64 = '', mimeType = 'image/jpeg' } = await readJson(req);
      const dataUrl = String(imageBase64).startsWith('data:')
        ? String(imageBase64)
        : `data:${String(mimeType).split(';')[0].trim() || 'image/jpeg'};base64,${String(imageBase64)}`;
      if (!dataUrl.includes(',') || dataUrl.length < 40) {
        return sendJson(res, 400, { message: 'Valid imageBase64 is required.' });
      }
      const r = await fetch('https://api.sarvam.ai/v2/chat/completions', {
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
      });
      if (!r.ok) {
        return sendJson(res, 502, { message: `Token Factory vision failed (${r.status})` });
      }
      const data = await r.json();
      const raw = data.choices?.[0]?.message?.content?.trim() ?? '[]';
      const match = raw.match(/\[[\s\S]*\]/);
      let items = [];
      if (match) {
        const parsed = JSON.parse(match[0]);
        items = parsed.map((x) => ({
          name: String(x.name ?? 'Food item'),
          serving: String(x.serving ?? '1 serving'),
          kcal: Math.max(0, Math.round(Number(x.kcal) || 0)),
          p: Math.max(0, Math.round(Number(x.p) || 0)),
          c: Math.max(0, Math.round(Number(x.c) || 0)),
          f: Math.max(0, Math.round(Number(x.f) || 0)),
        }));
      }
      return sendJson(res, 200, {
        items,
        model: 'gemma4',
        estimated: true,
        requiresConfirmation: true,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/parse-plan-pdf') {
      const { pdfBase64 = '', language = 'en-IN' } = await readJson(req);
      const clean = String(pdfBase64).includes(',')
        ? String(pdfBase64).split(',')[1]
        : String(pdfBase64);
      const buffer = Buffer.from(clean, 'base64');
      if (buffer.length < 16 || buffer.length > 10 * 1024 * 1024) {
        return sendJson(res, 400, { message: 'Valid PDF (<=10 MiB) is required.' });
      }
      const slot = await client.docAi.createUploadUrl({ content_type: 'application/pdf' });
      const uploadRes = await fetch(slot.url, {
        method: slot.method || 'PUT',
        headers: slot.headers || { 'Content-Type': 'application/pdf' },
        body: buffer,
      });
      if (!uploadRes.ok) {
        return sendJson(res, 502, { message: `DocAI upload failed (${uploadRes.status})` });
      }
      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const job = await client.docAi.parse({
        upload_ids: slot.upload_id,
        language: langCode,
        output_format: 'md',
        digital_text: true,
      });
      const jobId = job.job_id;
      let status = job.status;
      for (let i = 0; i < 15; i += 1) {
        if (status === 'completed' || status === 'failed') break;
        await new Promise((r) => setTimeout(r, 1500));
        const st = await client.docAi.getStatus(jobId, {});
        status = st.status;
      }
      if (status !== 'completed') {
        return sendJson(res, 202, {
          jobId,
          status,
          markdown: '',
          message: 'Document AI job is still processing. Retry shortly.',
          model: 'sarvam-vision-v1',
          provider: 'sarvam-backend',
        });
      }
      const results = await client.docAi.getResults(jobId, {});
      return sendJson(res, 200, {
        jobId,
        status,
        results,
        requiresConfirmation: true,
        model: 'sarvam-vision-v1',
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/voice-clone/peptalk') {
      const {
        consent = false,
        refAudioBase64 = '',
        refMimeType = 'audio/mp4',
        voiceId = '',
        summaryText = '',
        language = 'en-IN',
      } = await readJson(req);
      if (!consent) {
        return sendJson(res, 400, {
          message: 'Explicit voice cloning consent is required.',
        });
      }
      const langCode = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';
      const langName = LANGUAGE_NAMES[langCode] ?? 'English';
      const scriptRes = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `Write a short, energetic, encouraging 2-sentence weekly fitness pep talk in ${langName} (${langCode}). Keep it under 280 characters.`,
          },
          { role: 'user', content: String(summaryText || 'Solid week of workouts and nutrition.') },
        ],
        max_tokens: 140,
        temperature: 0.7,
      });
      const pepTalk =
        scriptRes.choices?.[0]?.message?.content?.trim().slice(0, 900) ||
        'Great consistency this week! Keep showing up and stay hydrated.';

      let createdVoiceId = String(voiceId || '').trim() || undefined;
      if (!createdVoiceId) {
        const clean = String(refAudioBase64).includes(',')
          ? String(refAudioBase64).split(',')[1]
          : String(refAudioBase64);
        const buf = Buffer.from(clean, 'base64');
        if (buf.length < 100) {
          return sendJson(res, 400, { message: 'Reference audio clip or voiceId is required.' });
        }
        const refFile = new File([buf], 'ref.m4a', { type: String(refMimeType).split(';')[0] || 'audio/mp4' });
        const cloned = await client.voiceCloning.createVoice({
          name: `atehon-${Date.now()}`,
          language: langCode,
          file: refFile,
        });
        createdVoiceId = cloned.data?.voice_id ?? cloned.voice_id;
      }

      const audioRes = await client.voiceCloning.convert({
        voice_id: createdVoiceId,
        text: pepTalk,
        language_code: langCode,
        output_audio_codec: 'wav',
      });
      return sendJson(res, 200, {
        voiceId: createdVoiceId,
        pepTalk,
        audioBase64: audioRes.audios?.[0] ?? audioRes.audio ?? '',
        mimeType: 'audio/wav',
        language: langCode,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'DELETE' && url.startsWith('/api/v1/ai/voice-clone/')) {
      const voiceId = decodeURIComponent(url.replace('/api/v1/ai/voice-clone/', '').trim());
      if (!voiceId) return sendJson(res, 400, { message: 'voiceId required' });
      await client.voiceCloning.deleteVoice(voiceId);
      return sendJson(res, 200, { deleted: true, voiceId, provider: 'sarvam-backend' });
    }

    return sendJson(res, 404, { message: `Not found: ${url}` });
  } catch (err) {
    return sendJson(res, 500, { message: err?.message ?? 'Internal server error' });
  }
});

const port = Number(process.env.AI_PORT ?? 3000);
server.listen(port, () => {
  console.log(`ATEHON Sarvam AI dev server listening on http://localhost:${port}`);
});
