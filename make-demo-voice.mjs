// Records every line of the demo with Sarvam's male voices and saves them
// to public/audio, so the demo sounds the same on every device.
//
//   npm run voices
//
// Needs SARVAM_API_KEY in .env (or in the environment). Run it once, then
// commit public/audio. The app uses these files when they exist and falls
// back to the browser's own voice when they don't.

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { kioskScene, deskScene, phoneScene, DEMO_SUMMARY } from '../src/demo.js';
import { tr, fmt, short } from '../src/i18n.js';
import { speakable, lineId, VOICE_ROLES, PACE } from '../src/speech-text.js';

const OUT = new URL('../public/audio/', import.meta.url);

async function loadKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY;
  try {
    const env = await readFile(new URL('../.env', import.meta.url), 'utf8');
    const m = env.match(/^SARVAM_API_KEY=(.+)$/m);
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}

// A stand-in for the app that only notes down what would be spoken.
// It mirrors the speak calls in App.jsx (demo mode, doctor speaks Kannada).
function collector() {
  const lines = new Map();
  const add = (role, lang, text) => {
    if (!text) return;
    const id = lineId(role, lang, text);
    if (!lines.has(id)) lines.set(id, { id, role, lang, text: speakable(text) });
  };
  const nothing = () => {};
  let view = 'idle';
  const A = {
    lines,
    reset: nothing, scene: nothing, narrate: nothing, setPatientLang: nothing, view: (v) => { view = v; }, prepDesk: nothing,
    ensureSummary: nothing, token: nothing, chips: nothing, answer: nothing, finish: nothing,
    wait: async () => {},
    chapter: async () => {},
    tap: async () => {},
    fill: async () => {},
    noise: async () => {},
    app: async (key, { speakIn = [], vars, text } = {}) => { for (const l of speakIn) add('app', l, text ? text[short(l)] : fmt(tr(key, l), vars)); },
    say: async (who, text) => {
      const srcLang = text.src === 'hi' ? 'hi-IN' : 'kn-IN';
      add(who, srcLang, text[text.src]);
      if (view === 'register') return; // the kiosk does not speak the Kannada copy
      if (who === 'doctor') add('app', 'hi-IN', text.hi);
      else add('app', 'kn-IN', text[short('kn-IN')]);
    },
    readback: async (text) => add('app', 'hi-IN', text.hi),
    playSummary: async () => add('app', 'hi-IN', DEMO_SUMMARY.voice),
  };
  return A;
}

async function main() {
  const key = await loadKey();
  if (!key) {
    console.error('Add SARVAM_API_KEY to .env first.');
    process.exit(1);
  }
  const A = collector();
  await kioskScene(A);
  await deskScene(A);
  await phoneScene(A);
  const lines = [...A.lines.values()];
  await mkdir(OUT, { recursive: true });
  console.log(`Recording ${lines.length} lines (voices: ${JSON.stringify(VOICE_ROLES)})`);

  for (const [i, line] of lines.entries()) {
    const file = new URL(`${line.id}.wav`, OUT);
    if (existsSync(file)) { console.log(`  ${i + 1}/${lines.length} already there`); continue; }
    const r = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-subscription-key': key },
      body: JSON.stringify({ text: line.text, language_code: line.lang, model: 'bulbul:v3', speaker: VOICE_ROLES[line.role], pace: PACE }),
    });
    const d = await r.json();
    if (!r.ok || !d.audios?.[0]) {
      console.error(`  failed on "${line.text}":`, JSON.stringify(d));
      process.exit(1);
    }
    await writeFile(file, Buffer.from(d.audios.join(''), 'base64'));
    console.log(`  ${i + 1}/${lines.length} ${line.role} ${line.lang}: ${line.text.slice(0, 50)}`);
  }
  await writeFile(new URL('manifest.json', OUT), JSON.stringify({ ids: lines.map((l) => l.id) }, null, 2));
  console.log('Done. Commit the public/audio folder.');
}

main();
