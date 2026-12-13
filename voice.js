// Audio in and out: the API client, speech playback and the hands-free mic.

export async function api(name, body) {
  const r = await fetch(`/api/${name}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `API ${name} failed`);
  return d;
}

export async function checkLive() {
  try {
    const d = await api('health');
    return Boolean(d.live);
  } catch {
    return false;
  }
}

import { speakable, lineId, VOICE_ROLES, VOICE_GENDER, VOICE_TUNE, PACE } from './speech-text.js';

let currentAudio = null;
let paused = false;

let speakGen = 0;
export function stopSpeaking() {
  speakGen += 1;
  try { window.speechSynthesis?.cancel(); } catch {}
  if (currentAudio) { const a = currentAudio; currentAudio = null; a.pause(); a.dispatchEvent(new Event('ended')); }
}
export function pauseSpeaking() {
  paused = true;
  currentAudio?.pause();
  try { window.speechSynthesis?.pause(); } catch {}
}
export function resumeSpeaking() {
  paused = false;
  currentAudio?.play().catch(() => {});
  try { window.speechSynthesis?.resume(); } catch {}
}

const estimate = (text) => Math.min(11000, Math.max(1800, (text || '').length * 78));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- browser voices: always pick a male voice when there is one ----------
const MALE = /(madhur|hemant|prabhat|gagan|ravi|rishi|aarav|arjun|abhilash|karun|hitesh|pradeep|tanmay|bashkar|bhaskar|sagar|manohar|mohan|niranjan|aditya|rahul|\bmale\b|\bman\b|hid|hie|hic|knd|kne)/i;
const FEMALE = /(swara|kalpana|lekha|sapna|heera|priya|neerja|veena|female|ananya|aditi|raveena|tanisha|sangeeta|shruti|pallavi|vani|kajal|google|samantha|karen|zira|hia|hib|kna|knb|woman)/i;
let voicesP = null;
function voicesReady() {
  if (voicesP) return voicesP;
  voicesP = new Promise((res) => {
    const s = window.speechSynthesis;
    if (!s) return res([]);
    const v = s.getVoices();
    if (v.length) return res(v);
    const t = setTimeout(() => res(s.getVoices()), 1500);
    s.addEventListener?.('voiceschanged', () => { clearTimeout(t); res(s.getVoices()); }, { once: true });
  });
  return voicesP;
}
const chosen = {};
async function pickVoice(lang, gender = 'male') {
  const key = `${lang}|${gender}`;
  if (key in chosen) return chosen[key];
  const vs = await voicesReady();
  const prefix = lang.split('-')[0].toLowerCase();
  const norm = (v) => (v.lang || '').replace('_', '-');
  const cands = vs.filter((v) => norm(v).toLowerCase().startsWith(prefix));
  const want = gender === 'female' ? FEMALE : MALE;
  const avoid = gender === 'female' ? MALE : FEMALE;
  const score = (v) => (want.test(v.name) ? 4 : 0) - (avoid.test(v.name) ? 3 : 0) + (norm(v) === lang ? 1 : 0);
  cands.sort((a, b) => score(b) - score(a));
  chosen[key] = cands[0] || null;
  return chosen[key];
}

// Browser voice. If the device has no voice for the language, it waits
// for about as long as the sentence would take, so the demo keeps its pace.
export async function speakBrowser(text, voiceLang, { enabled = true, gender = 'male', tune = VOICE_TUNE.app } = {}) {
  const say = speakable(text);
  const synth = window.speechSynthesis;
  const voice = enabled && synth ? await pickVoice(voiceLang, gender) : null;
  if (!voice) { await sleep(estimate(say)); return; }
  await new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    const u = new SpeechSynthesisUtterance(say);
    u.voice = voice;
    u.lang = voice.lang;
    u.pitch = tune.pitch;
    u.rate = tune.rate;
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, estimate(say) + 8000);
    synth.speak(u);
  });
}

function playUrl(url) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    currentAudio = a;
    const done = () => { if (currentAudio === a) currentAudio = null; resolve(); };
    a.addEventListener('ended', done, { once: true });
    a.addEventListener('error', done, { once: true });
    if (!paused) a.play().catch(done);
  });
}

// ---------- demo voice: pre-made male voice files when present ----------
let manifest = null;
export async function loadDemoAudio() {
  if (manifest) return manifest;
  try {
    const r = await fetch('audio/manifest.json', { cache: 'no-cache' });
    manifest = r.ok ? new Set((await r.json()).ids || []) : new Set();
  } catch {
    manifest = new Set();
  }
  return manifest;
}

export async function speakDemo(text, lang, voiceLang, role = 'app', { enabled = true } = {}) {
  if (!enabled) { await sleep(estimate(speakable(text))); return; }
  const m = await loadDemoAudio();
  const id = lineId(role, lang, text);
  if (m.has(id)) return playUrl(`audio/${id}.wav`);
  return speakBrowser(text, voiceLang, { gender: VOICE_GENDER[role] || 'male', tune: VOICE_TUNE[role] || VOICE_TUNE.app });
}

// ---------- live voice: Sarvam, male speaker ----------
// Live voice, made fast:
// 1. Every spoken line is cached, so repeats and "Hear again" are instant.
// 2. Long lines are split into sentences. All sentences are requested at once,
//    and the first one starts playing as soon as it arrives.
// 3. Dubhashi's fixed lines are fetched in advance with prefetchVoice().
const ttsCache = new Map();
function ttsFetch(text, lang, role = 'app') {
  const k = `${role}|${lang}|${text}`;
  if (!ttsCache.has(k)) {
    const p = api('tts', { text: speakable(text), lang, speaker: VOICE_ROLES[role] || VOICE_ROLES.app, pace: PACE })
      .then((r) => { if (!r.audio) throw new Error('no audio'); return `data:audio/wav;base64,${r.audio}`; });
    p.catch(() => ttsCache.delete(k));
    ttsCache.set(k, p);
  }
  return ttsCache.get(k);
}
const sentences = (t) => (t.match(/[^।.!?]+[।.!?]*/g) || [t]).map((x) => x.trim()).filter(Boolean);

function chunkText(text) {
  const chunks = [];
  for (const x of sentences(text)) {
    if (chunks.length && (chunks[chunks.length - 1].length < 40 || x.length < 12)) chunks[chunks.length - 1] += ` ${x}`;
    else chunks.push(x);
  }
  return chunks.length ? chunks : [text];
}

export function prefetchVoice(lines) {
  for (const [text, lang, role] of lines) {
    if (text) for (const c of chunkText(text)) ttsFetch(c, lang, role).catch(() => {});
  }
}

export async function speakLive(text, lang, voiceLang, role = 'app') {
  const gen = speakGen;
  try {
    const urls = chunkText(text).map((c) => ttsFetch(c, lang, role));
    for (const u of urls) {
      const url = await u;
      if (gen !== speakGen) return; // stopped, or moved to another screen
      await playUrl(url);
    }
  } catch {
    if (gen !== speakGen) return;
    await speakBrowser(text, voiceLang, { gender: VOICE_GENDER[role] || VOICE_GENDER.app, tune: VOICE_TUNE[role] || VOICE_TUNE.app });
  }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

// Hands-free mic. Listens all the time, starts recording when someone
// speaks and stops after a short silence. Also tracks background noise.
export async function createMic({ onLevel, onUtterance, onNoise }) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(
    (m) => window.MediaRecorder?.isTypeSupported?.(m)
  ) || '';

  let floor = 0.01;
  let rec = null;
  let chunks = [];
  let startedAt = 0;
  let loudSince = 0;
  let quietSince = 0;
  let calmSince = 0;
  let recSum = 0;
  let recN = 0;
  let noisy = false;
  let paused = false;
  let raf = 0;

  const begin = () => {
    chunks = [];
    recSum = 0;
    recN = 0;
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const dur = performance.now() - startedAt;
      const blob = new Blob(chunks, { type: rec?.mimeType || mime || 'audio/webm' });
      rec = null;
      if (dur > 650 && !paused) onUtterance(blob, dur);
    };
    startedAt = performance.now();
    rec.start();
  };
  const end = () => rec && rec.state === 'recording' && rec.stop();
  const discard = () => {
    if (!rec) return;
    const r = rec;
    rec = null;
    r.onstop = null;
    try { r.stop(); } catch {}
  };
  const setNoisy = (v) => { if (v !== noisy) { noisy = v; onNoise(v); } };

  const tick = () => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    const now = performance.now();
    const threshold = Math.max(0.018, floor * 2.6);
    onLevel(Math.min(1, rms * 9));

    if (!paused) {
      if (!rec) {
        if (rms <= threshold) {
          floor = floor * 0.97 + rms * 0.03; // learn the room's quiet level
          loudSince = 0;
          if (!calmSince) calmSince = now;
          if (noisy && now - calmSince > 3000) setNoisy(false);
        } else {
          calmSince = 0;
          if (!loudSince) loudSince = now;
          if (now - loudSince > 110) { begin(); quietSince = 0; }
        }
      } else {
        recSum += rms;
        recN += 1;
        if (rms < threshold) {
          if (!quietSince) quietSince = now;
          if (now - quietSince > 800) { end(); loudSince = 0; }
        } else quietSince = 0;
        // 12 seconds of sound with no pause is not speech: it's a noisy room.
        // Drop it, raise the bar to the new background level, and warn.
        if (now - startedAt > 12000) {
          discard();
          floor = Math.max(floor, (recSum / Math.max(1, recN)) * 0.9);
          loudSince = 0;
          calmSince = 0;
          setNoisy(true);
        }
      }
    }
    raf = requestAnimationFrame(tick);
  };
  tick();

  return {
    pause(v) {
      paused = v;
      if (v) { discard(); loudSince = 0; }
    },
    stop() {
      cancelAnimationFrame(raf);
      try { rec?.stop(); } catch {}
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}
