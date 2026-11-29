// Pure helpers shared by the app and the voice generator script.

// Which Sarvam voice speaks for whom. One fixed voice per role, so the
// demo never switches voices: two women (Sunita, Dr. Kavya) who speak different
// languages in different voices, and Dubhashi as the one male voice.
export const VOICE_ROLES = {
  patient: 'ritu', // Sunita, the patient: female
  doctor: 'kavya', // Dr. Kavya: female, a lower, slower voice than Sunita
  app: 'shubh', // Dubhashi, the interpreter: a different male voice, a little higher
};
export const VOICE_GENDER = { patient: 'female', doctor: 'female', app: 'male' };
// Browser fallback: if the device has only one voice, pitch keeps the three apart.
export const VOICE_TUNE = { patient: { pitch: 1.15, rate: 0.92 }, doctor: { pitch: 0.9, rate: 0.88 }, app: { pitch: 1.12, rate: 0.95 } };
// Speaking pace for recorded and live Sarvam voices (1 = normal). A little slower is easier to follow.
export const PACE = 0.9;

// Text as it should be spoken: no quote marks, no question marks,
// no dashes or ellipses that a voice might read out.
export function speakable(text) {
  return (text || '')
    .replace(/[“”"‘’']/g, '')
    .replace(/[?？]/g, '')
    .replace(/[—–]/g, ', ')
    .replace(/…/g, ', ')
    .replace(/×/g, ' ')
    .replace(/\s+([,.।])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/,\s*([.।])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// Stable id for one spoken line, used to find a pre-made audio file.
export function lineId(role, lang, text) {
  const s = `${role}|${lang}|${speakable(text)}`;
  let h = 0x811c9dc5;
  for (const ch of s) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
