import { handler, sarvam } from './_sarvam.js';

// Body: { text, lang: "hi-IN", speaker?: "shubh" }
// Returns: { audio: base64 wav }
export default handler(async ({ text, lang, speaker = 'shubh', pace = 0.9 }) => {
  if (!text) return { audio: null };
  const d = await sarvam('/text-to-speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 2500), language_code: lang, model: 'bulbul:v3', speaker, pace }),
  });
  return { audio: d.audios?.[0] || null };
});
