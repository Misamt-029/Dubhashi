import { handler, sarvam } from './_sarvam.js';

// Speech to text with automatic language detection.
// Body: { audio: base64 string, mime: "audio/webm" }
// Returns: { transcript, language_code, language_probability }
export default handler(async ({ audio, mime = 'audio/webm' }) => {
  if (!audio) throw Object.assign(new Error('No audio'), { status: 400 });
  const bytes = Buffer.from(audio, 'base64');
  const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : mime.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime.split(';')[0] }), `speech.${ext}`);
  form.append('model', 'saaras:v4');
  form.append('language_code', 'unknown');
  const d = await sarvam('/speech-to-text', { method: 'POST', body: form });
  return {
    transcript: (d.transcript || '').trim(),
    language_code: d.language_code || null,
    language_probability: d.language_probability ?? null,
  };
});
