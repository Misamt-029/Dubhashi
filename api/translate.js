import { handler, sarvam } from './_sarvam.js';

// Body: { text, source: "hi-IN", target: "kn-IN" }
// Returns: { text, via }
// Tries mayura first (best for everyday speech), then sarvam-translate,
// then a free public translator, so one failing service doesn't stop the visit.
const call = (model, text, source, target) => sarvam('/translate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    input: text.slice(0, 1000),
    source_language_code: source,
    target_language_code: target,
    model,
    numerals_format: 'international',
  }),
}).then((d) => d.translated_text || '');

async function publicFallback(text, source, target) {
  const pair = `${source.split('-')[0]}|${target.split('-')[0]}`;
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=${pair}`, { signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  const out = d?.responseData?.translatedText || '';
  if (!out || /MYMEMORY WARNING|INVALID/i.test(out)) throw new Error('Fallback translator failed');
  return out;
}

export default handler(async ({ text, source, target }) => {
  if (!text) return { text: '' };
  if (source === target) return { text, via: 'same' };
  const first = source === 'as-IN' || target === 'as-IN' ? ['sarvam-translate:v1'] : ['mayura:v1', 'sarvam-translate:v1'];
  for (const m of first) {
    try {
      const out = await call(m, text, source, target);
      if (out) return { text: out, via: m };
    } catch {}
  }
  return { text: await publicFallback(text, source, target), via: 'fallback' };
});
