import 'dotenv/config';
import { SarvamAIClient } from 'sarvamai';

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  console.error('SARVAM_API_KEY is missing from environment.');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

const response = await client.chat.completions({
  model: 'sarvam-105b-conversations',
  messages: [
    { role: 'user', content: 'Say hello as ATEHON fitness coach in one short sentence.' },
  ],
  max_tokens: 120,
});

console.log(response.choices?.[0]?.message?.content ?? JSON.stringify(response, null, 2));
