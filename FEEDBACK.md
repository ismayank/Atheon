# Sarvam AI SDK & Documentation Feedback

Issues and discrepancies encountered while integrating 9 Sarvam AI products into **ATEHON** using `sarvamai@1.1.25` (Node.js `v22.23.1`) on `2026-12-27`.

## 1. Sarvam Prism (`sarvam-prism`) — Docs vs SDK schema mismatch
- **Where:** `docs.sarvam.ai` Decisions API examples vs `sarvamai@1.1.25` (`SystemOneRequest.d.mts`).
- **Issue:** Web documentation examples show `options: ["billing", "engineering"]` for `choice` questions and `levels: 5` for `score` questions. The installed TypeScript SDK rejects those fields and requires `criteria: Record<string, string>` for `choice` and `criteria: string[]` for `score`.
- **Impact:** Following the web docs verbatim causes compile errors / `422` validation errors.
- **Fix used:** Used `criteria: { Push: '...', Maintain: '...', Rest: '...' }` and `criteria: ['Depleted', 'Low', 'Moderate', 'Ready', 'Peak']`.

## 2. Bulbul (`bulbul:v3`) — `target_language_code` vs `language_code`
- **Where:** `docs.sarvam.ai` TTS docs vs `sarvamai@1.1.25` (`TextToSpeechRequest.d.mts`).
- **Issue:** Docs reference `target_language_code` in several snippets (primarily streaming/WebSocket contexts), while REST `client.textToSpeech.convert(...)` in `sarvamai@1.1.25` fails TypeScript compilation with `TS2353` unless `language_code` is used.
- **Fix used:** Switched to `language_code`.

## 3. Odia BCP-47 Code Inconsistency (`od-IN` vs `or-IN`)
- **Where:** `bulbul:v3`, `saaras:v4`, `mayura:v1` vs `DictateLanguageCode` in `sarvamai@1.1.25`.
- **Issue:** Most Sarvam APIs use `od-IN` for Odia, whereas `Dictate` expects `or-IN` and rejects `od-IN` in TypeScript (`TS2322: Did you mean '"sd-IN"'?`).
- **Fix used:** Mapped `od-IN` → `or-IN` specifically before calling `client.dictate.transcribe`.

## 4. Document AI Model Name (`sarvam-vision` vs `sarvam-vision-v1`)
- **Where:** `docs.sarvam.ai` marketing/overview docs vs `DocAiParseRequest.d.mts`.
- **Issue:** Docs often refer to the model as `sarvam-vision`, but the `docAi.parse` endpoint explicitly returns `400 MODEL_INVALID` for `sarvam-vision` and requires `sarvam-vision-v1` (or omitting `model`).
- **Fix used:** Omitted `model` so the API defaults cleanly to `sarvam-vision-v1`.

## 5. Voice Cloning `createVoice` Required `language` Field
- **Where:** `sarvamai@1.1.25` (`CreateVoiceRequest.d.mts`).
- **Issue:** Documentation emphasizes cross-lingual cloning where language is optional on `convert`, so it's easy to miss that `createVoice` strictly requires `language: string`.
- **Fix used:** Passed `language` from the user's selected language code.

## 6. Speech-to-Text (`saaras:v4`) MIME Type Sensitivity
- **Where:** `POST /speech-to-text` with native iOS `.m4a` recordings.
- **Issue:** Sending an `.m4a` file whose MIME type defaults to `application/octet-stream` or gets labeled `recording.webm` returns `400 Failed to read the file, please check the audio format.`
- **Fix used:** Added magic-byte container sniffing (`ftyp` → `.m4a`/`audio/mp4`, `RIFF` → `.wav`, `OggS` → `.ogg`, WebM → `.webm`) on the backend before constructing the `File`.

## 7. `sarvamai` SDK Classes Have Empty Prototype in `Object.keys` Inspection
- **Where:** Runtime debugging (`Object.keys(Object.getPrototypeOf(client.dictate))` returned `[]`).
- **Issue:** Methods are attached as class arrow properties / lazy getters, so quick runtime introspection looks empty even though the methods exist and work. Reading `reference.md` and `.d.mts` files inside the package was much more reliable.
