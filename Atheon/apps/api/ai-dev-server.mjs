import 'dotenv/config';
import http from 'node:http';
import { SarvamAIClient } from 'sarvamai';

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  console.error('SARVAM_API_KEY is missing from .env');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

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

  try {
    if (req.method === 'GET' && url === '/api/v1/ai/health') {
      return sendJson(res, 200, {
        configured: true,
        mode: 'standalone-ai-dev-server',
        chatModel: 'sarvam-105b-conversations',
        sttModel: 'saaras:v4',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/chat') {
      const { prompt = '', context } = await readJson(req);
      const statsLine = context
        ? `User live data — Goal: ${context.goalName ?? 'General'}, Calories: ${context.kcalConsumed ?? 0}/${context.kcalTarget ?? 2400} kcal, Protein: ${context.proteinConsumed ?? 0}/${context.proteinTarget ?? 150} g, Steps: ${context.steps ?? 0}/${context.stepGoal ?? 10000}, Water: ${context.waterL ?? 0}/${context.waterGoalL ?? 3} L, Sleep: ${context.sleepHours ?? 0} h, Readiness: ${context.readiness ?? 0}%, Weekly volume: ${context.totalVolumeKg ?? 0} kg, Sessions: ${context.sessionsCount ?? 0}.`
        : 'No live user metrics provided.';

      const response = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content: `You are ATEHON Coach, a concise, practical fitness and Indian nutrition companion. Answer using the user's live data below. Never give medical diagnoses. Keep replies short (2–4 sentences).\n${statsLine}`,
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
        toolLabel: 'sarvam-105b-conversations · live',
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

      const out = await client.speechToText.transcribe({
        file,
        model: 'saaras:v4',
        language_code: language,
      });

      return sendJson(res, 200, {
        transcript: out.transcript ?? '',
        languageCode: out.language_code ?? language,
        provider: 'sarvam-backend',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/ai/parse-meal') {
      const { transcript = '' } = await readJson(req);
      const response = await client.chat.completions({
        model: 'sarvam-105b-conversations',
        messages: [
          {
            role: 'system',
            content:
              'Extract food items from the user meal description. Return ONLY a raw JSON array (no markdown fences) where each object has keys: name (string), serving (string), kcal (integer), p (integer protein grams), c (integer carb grams), f (integer fat grams). Use accurate Indian nutrition estimates.',
          },
          { role: 'user', content: String(transcript) },
        ],
        max_tokens: 400,
        temperature: 0.2,
      });

      const raw = response.choices?.[0]?.message?.content?.trim() ?? '[]';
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
      return sendJson(res, 200, { items, provider: 'sarvam-backend' });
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
