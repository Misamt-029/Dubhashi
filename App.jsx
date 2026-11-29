import { useEffect, useRef, useState } from 'react';
import { LANGS, PATIENT_LANGS, TREAT_AS, short, tr, phrase, yesNo, fmt } from './i18n.js';
import {
  api, checkLive, createMic, speakDemo, speakLive, stopSpeaking, pauseSpeaking, resumeSpeaking, blobToBase64, loadDemoAudio,
} from './voice.js';
import { createRunner, runJourney, kioskScene, deskScene, phoneScene, DEMO_SUMMARY, DEMO_NAMES } from './demo.js';
import { extractPrescription, extractAllergy, extractRegistration, readbackEnglish, timesOfDay } from './extract.js';
import { readSummaryFromUrl } from './summary.js';
import { Aurora } from './ui.jsx';
import { Home, Journey, KioskPage, DeskPage, PhonePage } from './screens.jsx';

const EMPTY_FORM = { name: '', age: '', lang: '', complaint: '', dept: 'General OPD' };
const ROUTES = ['journey', 'kiosk', 'desk', 'phone'];
const readRoute = () => {
  const h = location.hash.replace('#', '');
  return ROUTES.includes(h) ? h : 'home';
};
let nextId = 1;

// Does a medicine belong to a group the patient is allergic to?
function conflicts(medicine, allergy) {
  const m = (medicine || '').toLowerCase();
  const a = (allergy || '').toLowerCase();
  if (!m || !a) return false;
  if (m.includes(a)) return true;
  const groups = { penicillin: /cillin|penem|cef/, sulfa: /sulfa|sulpha|cotrimox/, aspirin: /aspirin|ibuprofen|diclofenac|naproxen/ };
  return Object.entries(groups).some(([k, re]) => a.includes(k) && re.test(m));
}

export default function App() {
  const [initial] = useState(() => readSummaryFromUrl());
  const [route, setRoute] = useState(() => (initial ? 'phone' : readRoute()));
  const [fromQR] = useState(Boolean(initial));
  const [summary, setSummary] = useState(initial);
  const [liveReady, setLiveReady] = useState(false);
  const [mode, setMode] = useState('demo');
  const [view, setView] = useState('idle'); // idle | register | consult | end | summary
  const [docLang, setDocLang] = useState('kn-IN');
  const [patLang, setPatLang] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [orb, setOrb] = useState(null);
  const [micLevel, setMicLevel] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [token, setToken] = useState(null);
  const [chips, setChips] = useState([]);
  const [banner, setBanner] = useState(null);
  const [f2f, setF2f] = useState(false);
  const [override, setOverride] = useState('auto');
  const [micOn, setMicOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  // demo player
  const [demoOn, setDemoOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [scene, setScene] = useState(0);
  const [beats, setBeats] = useState({ done: 0, total: 1 });
  const [narration, setNarration] = useState('');
  const [finished, setFinished] = useState(false);
  const [chapter, setChapter] = useState(null);
  const [turn, setTurn] = useState(null); // { from, to, phase } who is talking to whom right now
  const [tap, setTap] = useState(null); // demo: which button the doctor is tapping
  const [endAsk, setEndAsk] = useState(false);

  const runner = useRef(null);
  const mic = useRef(null);
  const pending = useRef(null);
  const rxList = useRef([]);
  const allergyRef = useRef(null);
  const queue = useRef(Promise.resolve());
  const lastNoise = useRef(0);
  const summaryRef = useRef(summary);
  summaryRef.current = summary;
  const st = useRef({});
  st.current = { view, patLang, docLang, override, voiceOn, mode, form, token, route };

  useEffect(() => { checkLive().then(setLiveReady); loadDemoAudio(); }, []);
  useEffect(() => { if (err) { const t = setTimeout(() => setErr(null), 6000); return () => clearTimeout(t); } }, [err]);

  // ---------- routing ----------
  useEffect(() => {
    const onHash = () => { stopAll(); resetAll(); setRoute(readRoute()); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = (r) => {
    stopAll();
    resetAll();
    setRoute(r);
    try { history.replaceState(null, '', r === 'home' ? location.pathname + location.search : `#${r}`); } catch {}
    window.scrollTo?.(0, 0);
  };

  // ---------- shared actions ----------
  const pushMsg = (m) => { const id = nextId++; setMsgs((x) => [...x, { id, ...m }]); return id; };
  const updateMsg = (id, patch) => setMsgs((x) => x.map((m) => (m.id === id ? { ...m, ...patch, text: { ...m.text, ...(patch.text || {}) } } : m)));
  const bump = () => setBeats((b) => ({ ...b, done: b.done + 1 }));

  function resetAll() {
    stopSpeaking();
    setMsgs([]); setChips([]); setForm(EMPTY_FORM); setToken(null); setBanner(null); setOrb(null);
    setSummary(initial); setPatLang(null); setView('idle'); setNarration(''); setFinished(false); setChapter(null); setScene(0); setTurn(null); setTap(null); setEndAsk(false);
    pending.current = null; rxList.current = []; allergyRef.current = null;
  }
  function stopAll() {
    runner.current?.cancel();
    runner.current = null;
    setDemoOn(false); setPaused(false);
    mic.current?.stop(); mic.current = null; setMicOn(false); setMicLevel(0);
    stopSpeaking();
  }

  const voiceOf = (lang) => LANGS[lang]?.voice || lang;

  // Speak through the right engine for the mode.
  const speak = async (text, lang, run, role = 'app') => {
    if (!text) return;
    if (st.current.mode === 'live') {
      mic.current?.pause(true);
      await speakLive(text, lang, voiceOf(lang));
      mic.current?.pause(false);
      return;
    }
    const p = speakDemo(text, lang, voiceOf(lang), role, { enabled: st.current.voiceOn });
    if (run) await run.race(p, stopSpeaking); else await p;
  };

  const setChipState = (keys, state) => setChips((cs) => cs.map((c) => (!keys || keys.includes(c.k) ? { ...c, state } : c)));
  const markBad = (keys) => setChips((cs) => cs.map((c) => (keys.includes(c.k) ? { ...c, state: 'bad' } : c.state === 'lit' ? { ...c, state: 'idle' } : c)));

  // ---------- demo ----------
  const startDemo = async (which, from = 0) => {
    stopAll();
    const run = createRunner();
    runner.current = run;
    setMode('demo'); st.current.mode = 'demo';
    setDemoOn(true); setPaused(false); setFinished(false);
    const A = {
      reset: () => {
        stopSpeaking();
        setMsgs([]); setChips([]); setForm(EMPTY_FORM); setToken(null); setBanner(null); setOrb(null);
        pending.current = null; rxList.current = []; allergyRef.current = null;
      },
      scene: (i, total) => { run.check(); setScene(i); setBeats({ done: 0, total }); },
      chapter: async (i) => {
        run.check();
        setScene(i);
        if (which !== 'journey') return;
        setNarration('');
        setChapter(i);
        try { await run.wait(3600); } finally { setChapter(null); }
      },
      narrate: (t) => setNarration(t),
      setPatientLang: (l) => { setPatLang(l); st.current.patLang = l; },
      view: (v) => { run.check(); if (v === 'consult') { setMsgs([]); setChips([]); } setView(v); st.current.view = v; },
      wait: (ms) => run.wait(ms),
      prepDesk: (p, lang) => {
        setForm((f) => (f.name ? f : { ...EMPTY_FORM, ...p }));
        setToken((t) => t || p.token);
        setPatLang(lang); st.current.patLang = lang;
        setBanner(null); setOrb(null);
      },
      ensureSummary: (s) => setSummary((x) => x || s),
      tap: async (target) => {
        run.check();
        setTap(target);
        await run.wait(1500);
        setTap(null);
      },
      app: async (key, { kind = 'info', speakIn = [], vars, text } = {}) => {
        run.check();
        const words = text || phrase(key, vars);
        pushMsg({ who: 'app', key, kind, text: words, stage: 2 });
        setOrb(kind === 'warn' ? 'warn' : 'app');
        setTurn({ from: 'app', to: speakIn.includes('kn-IN') ? 'doctor' : 'patient', phase: 'speaking' });
        if (speakIn.length) for (const l of speakIn) await speak(text ? text[short(l)] : fmt(tr(key, l), vars), l, run, 'app');
        else await run.wait(1800);
        setOrb(null);
        setTurn(null);
        bump();
        await run.wait(500);
      },
      say: async (who, text, { detect } = {}) => {
        run.check();
        const src = text.src;
        const docS = short(st.current.docLang);
        const target = who === 'doctor' ? 'hi' : docS;
        const srcLang = src === 'hi' ? 'hi-IN' : 'kn-IN';
        const tgtLang = who === 'doctor' ? 'hi-IN' : st.current.docLang;
        const other = who === 'doctor' ? 'patient' : 'doctor';
        const id = pushMsg({ who, src, text, stage: 1 });
        setOrb(who);
        setTurn({ from: who, to: other, phase: 'speaking' });
        await speak(text[src], srcLang, run, who);
        if (detect) { setPatLang(detect); st.current.patLang = detect; }
        // At the self-service kiosk nobody needs to hear the Kannada copy.
        if (st.current.view !== 'register') {
          setOrb('app');
          setTurn({ from: who, to: other, phase: 'translating' });
          await run.wait(900);
          updateMsg(id, { stage: 2 });
          setTurn({ from: who, to: other, phase: 'relaying' });
          await speak(text[target], tgtLang, run, 'app');
        } else {
          updateMsg(id, { stage: 2 });
        }
        setOrb(null);
        setTurn(null);
        bump();
        await run.wait(1100);
      },
      fill: async (fields) => {
        for (const [k, v] of Object.entries(fields)) {
          for (let i = 1; i <= v.length; i++) {
            run.check();
            setForm((f) => ({ ...f, [k]: v.slice(0, i) }));
            await new Promise((r) => setTimeout(r, 22));
          }
          await run.wait(220);
        }
      },
      token: (t) => { setToken(t); bump(); },
      noise: async (on) => {
        setBanner(on ? 'noise' : null);
        setOrb(on ? 'warn' : null);
        if (on) bump();
        await run.wait(on ? 900 : 200);
      },
      chips: (list) => setChips((cs) => {
        const old = Object.fromEntries(cs.map((c) => [c.k, c]));
        return list.map((c) => ({ state: 'idle', ...c, ...(old[c.k] ? { state: old[c.k].state } : {}) }));
      }),
      readback: async (text, keys) => {
        run.check();
        pushMsg({ who: 'app', key: 'readback', kind: 'readback', text, stage: 2 });
        setOrb('app');
        setTurn({ from: 'app', to: 'patient', phase: 'checking' });
        if (keys) setChipState(keys, 'lit');
        await speak(text.hi, 'hi-IN', run, 'app');
        setOrb(null);
        setTurn(null);
        bump();
        await run.wait(700);
      },
      answer: (a, keys) => { if (a === 'no') markBad(keys); else setChipState(null, 'ok'); },
      finish: (s) => { setSummary(s); setView('end'); st.current.view = 'end'; setTurn(null); bump(); },
      playSummary: async () => {
        setOrb('patient');
        await speak(summaryRef.current?.voice, 'hi-IN', run, 'app');
        setOrb(null);
        bump();
      },
    };
    try {
      if (which === 'journey') await runJourney(A, from);
      if (which === 'kiosk') await kioskScene(A);
      if (which === 'desk') await deskScene(A);
      if (which === 'phone') await phoneScene(A);
      setFinished(true);
    } catch (e) {
      if (e.message !== 'cancelled') setErr(e.message);
    } finally {
      if (runner.current === run) { setDemoOn(false); setOrb(null); }
    }
  };

  const togglePause = () => {
    const r = runner.current;
    if (!r) return;
    if (r.paused) { r.resume(); resumeSpeaking(); setPaused(false); } else { r.pause(); pauseSpeaking(); setPaused(true); }
  };

  // ---------- live mode ----------
  const tl = async (text, from, to) => (from === to ? text : (await api('translate', { text, source: from, target: to })).text);

  const startMic = async () => {
    mic.current?.stop();
    mic.current = await createMic({
      onLevel: setMicLevel,
      onUtterance: (blob) => { queue.current = queue.current.then(() => onUtterance(blob)).catch((e) => setErr(e.message)); },
      onNoise: (noisy) => {
        setBanner(noisy ? 'noise' : null);
        setOrb(noisy ? 'warn' : null);
        if (noisy && Date.now() - lastNoise.current > 9000) {
          lastNoise.current = Date.now();
          const l = st.current.patLang || 'hi-IN';
          pushMsg({ who: 'app', key: 'noise', kind: 'warn', text: phrase('noise'), stage: 2 });
          speak(tr('noise', l), l);
        }
      },
    });
    setMicOn(true);
  };

  const startLive = async (where) => {
    stopAll();
    resetAll();
    setMode('live'); st.current.mode = 'live';
    // The doctor's desk waits for the doctor to tap the button in the middle.
    if (where === 'desk') { setView('ready'); st.current.view = 'ready'; return; }
    const v = 'register';
    setView(v); st.current.view = v;
    try {
      await startMic();
      const first = where === 'kiosk' ? 'askName' : 'askLang';
      pushMsg({ who: 'app', key: first, kind: 'info', text: phrase(first), stage: 2 });
      await speak(tr(first, 'hi-IN'), 'hi-IN');
    } catch {
      setErr('Microphone is not available. Allow mic access, or use the demo.');
      setMicOn(false);
    }
  };

  // Doctor taps the middle button: starts the session, then pauses and resumes it.
  const beginDesk = async () => {
    setView('consult'); st.current.view = 'consult';
    try {
      await startMic();
      const l = st.current.patLang || 'hi-IN';
      pushMsg({ who: 'app', key: 'intro', kind: 'info', text: phrase('intro'), stage: 2 });
      setTurn({ from: 'app', to: 'patient', phase: 'speaking' });
      setOrb('app');
      await speak(tr('intro', l), l);
      setOrb(null); setTurn(null);
    } catch {
      setErr('Microphone is not available. Allow mic access, or use the demo.');
      setMicOn(false);
    }
  };
  const onCenter = () => {
    if (st.current.mode === 'demo') { if (runner.current) togglePause(); return; }
    if (st.current.view === 'ready') { beginDesk(); return; }
    toggleMic();
  };
  const onReplay = async (text, lang) => {
    if (!text) return;
    stopSpeaking();
    if (st.current.mode === 'live') {
      mic.current?.pause(true);
      await speakLive(text, lang, voiceOf(lang));
      if (micOn) mic.current?.pause(false);
    } else {
      await speakDemo(text, lang, voiceOf(lang), 'app', { enabled: true });
    }
  };

  const toggleMic = () => {
    if (!mic.current) return;
    const next = !micOn;
    mic.current.pause(!next);
    setMicOn(next);
  };

  async function onUtterance(blob) {
    const s = st.current;
    setBusy(true);
    try {
      const audio = await blobToBase64(blob);
      const r = await api('stt', { audio, mime: blob.type });
      const text = r.transcript;
      if (!text) return;
      const lc = TREAT_AS[r.language_code] || r.language_code;

      const p = pending.current;
      if (p) {
        const yn = yesNo(text);
        if (yn) { pending.current = null; await onAnswer(p, yn, text); return; }
      }

      const isDoc = s.view !== 'register' && (s.override === 'doctor' || (s.override === 'auto' && (lc === s.docLang || lc === 'en-IN' || lc === 'kn-IN')));
      const who = isDoc ? 'doctor' : 'patient';
      let pl = s.patLang;
      if (who === 'patient' && !pl) {
        pl = PATIENT_LANGS.includes(lc) ? lc : 'hi-IN';
        setPatLang(pl); st.current.patLang = pl;
        if (s.view === 'consult') pushMsg({ who: 'app', key: 'greet', kind: 'info', text: phrase('greet'), stage: 2 });
      }
      pl = pl || 'hi-IN';
      const src = who === 'doctor' ? (lc === 'en-IN' ? 'en-IN' : s.docLang) : pl;

      if (r.language_probability != null && r.language_probability < 0.5) {
        pending.current = { type: 'heard', who, text, src, pl };
        const q = `${tr('heardQ', src)} “${text}”?`;
        pushMsg({ who: 'app', key: 'heardQ', kind: 'warn', text: { [short(src)]: q, en: `Not sure. Checking with the ${who}: “${text}”`, kn: `ಖಚಿತವಿಲ್ಲ. ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತಿದೆ: “${text}”` }, stage: 2 });
        await speak(q, src);
        return;
      }
      await interpret(who, text, src, pl, true);
    } finally {
      setBusy(false);
    }
  }

  async function interpret(who, text, src, pl, withVoice) {
    const s = st.current;
    const target = who === 'doctor' ? pl : s.docLang;
    const other = who === 'doctor' ? 'patient' : 'doctor';
    const id = pushMsg({ who, src: short(src), text: { [short(src)]: text }, stage: 1 });
    setOrb(who);
    setTurn({ from: who, to: other, phase: 'translating' });
    const [out, en] = await Promise.all([tl(text, src, target), short(src) === 'en' ? text : tl(text, src, 'en-IN')]);
    updateMsg(id, { stage: 2, text: { [short(target)]: out, en } });

    if (who === 'patient') {
      const al = extractAllergy(en);
      if (al) { allergyRef.current = al; addChips([{ k: 'allergy', en: `Allergy: ${al}`, p: `${tr('allergy', pl)}: ${al}`, warn: true }]); }
      if (s.view === 'register') { setOrb(null); await kioskNext(en, pl); return; }
    }
    if (withVoice) { setOrb('app'); setTurn({ from: who, to: other, phase: 'relaying' }); await speak(out, target); }
    setOrb(null);
    setTurn(null);

    if (who === 'doctor' && s.view === 'consult') {
      const rx = extractPrescription(en);
      if (rx) await startReadback(rx, pl);
    }
  }

  // Self-service kiosk: name and age, then the problem, then read it all
  // back. The token prints when the patient says yes.
  async function kioskNext(en, pl) {
    const f = extractRegistration(en);
    const cur = st.current.form;
    const next = { ...cur };
    if (!cur.name && f.name) next.name = f.name;
    if (!cur.age && f.age) next.age = f.age;
    if (!next.lang) next.lang = LANGS[pl].name;
    if (!(f.name || f.age) && cur.name && !cur.complaint) next.complaint = en;
    setForm(next);
    st.current.form = next;
    const ask = async (key) => {
      pushMsg({ who: 'app', key, kind: 'info', text: phrase(key), stage: 2 });
      setOrb('app'); await speak(tr(key, pl), pl); setOrb(null);
    };
    if (!next.name) return ask('askName');
    if (!next.complaint) return ask('askProblem');
    const english = `${next.name}${next.age ? `, ${next.age} years` : ''}. ${next.complaint}`;
    const line = `${await tl(english, 'en-IN', pl)} ${tr('confirmQ', pl)}`;
    pushMsg({ who: 'app', key: 'readback', kind: 'readback', text: { [short(pl)]: line, en: `Reading back: ${english}`, kn: 'ವಿವರಗಳನ್ನು ರೋಗಿಗೆ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.' }, stage: 2 });
    pending.current = { type: 'register' };
    setOrb('app'); await speak(line, pl); setOrb(null);
  }

  const addChips = (list) => setChips((cs) => {
    const keep = cs.filter((c) => !list.some((n) => n.k === c.k));
    return [...keep, ...list.map((c) => ({ state: 'idle', ...c }))];
  });

  async function startReadback(rx, pl) {
    // Safety edge case: the medicine clashes with an allergy the patient mentioned.
    const al = allergyRef.current;
    if (al && conflicts(rx.medicine, al)) {
      const kn = `ಎಚ್ಚರಿಕೆ: ರೋಗಿ ತಮಗೆ ${al} ಅಲರ್ಜಿ ಇದೆ ಎಂದು ಹೇಳಿದ್ದಾರೆ.`;
      pushMsg({ who: 'app', key: 'allergyCheck', kind: 'alert', text: { kn, en: `Check: the patient said they are allergic to ${al}. You prescribed ${rx.medicine}.` }, stage: 2 });
      setTurn({ from: 'app', to: 'doctor', phase: 'speaking' });
      setOrb('warn'); await speak(kn, st.current.docLang); setOrb(null); setTurn(null);
    }
    const list = [{ k: 'med', en: rx.medicine, p: rx.medicine }];
    if (rx.perDay) list.push({ k: 'freq', en: `${rx.perDay} times a day`, p: `${rx.perDay}×` });
    if (rx.food) list.push({ k: 'food', en: rx.food === 'after' ? 'After food' : 'Before food', p: tr(rx.food === 'after' ? 'afterFood' : 'beforeFood', pl) });
    if (rx.days) list.push({ k: 'days', en: `For ${rx.days} days`, p: `${rx.days} ${tr('days', pl)}` });
    if (rx.followUp) list.push({ k: 'fu', en: `Review in ${rx.followUp} days`, p: `${rx.followUp} ${tr('days', pl)}` });
    addChips(list);
    const line = `${await tl(readbackEnglish(rx), 'en-IN', pl)} ${tr('confirmQ', pl)}`;
    pushMsg({ who: 'app', key: 'readback', kind: 'readback', text: { [short(pl)]: line, en: `Reading back: ${readbackEnglish(rx)}`, kn: 'ರೋಗಿಗೆ ಔಷಧಿ ವಿವರ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.' }, stage: 2 });
    setChipState(list.map((c) => c.k), 'lit');
    pending.current = { type: 'readback', rx, line, keys: list.map((c) => c.k) };
    setOrb('app');
    await speak(line, pl);
    setOrb(null);
  }

  async function onAnswer(p, yn, text) {
    const s = st.current;
    if (p.type === 'register') {
      const pl = s.patLang || 'hi-IN';
      pushMsg({ who: 'patient', src: short(pl), text: { [short(pl)]: text }, stage: 2 });
      if (yn === 'yes') return printToken();
      const reset = { ...EMPTY_FORM, lang: s.form.lang };
      setForm(reset); st.current.form = reset;
      pushMsg({ who: 'app', key: 'regWrong', kind: 'warn', text: phrase('regWrong'), stage: 2 });
      return speak(tr('regWrong', pl), pl);
    }
    if (p.type === 'heard') {
      if (yn === 'yes') return interpret(p.who, p.text, p.src, p.pl, true);
      pushMsg({ who: 'app', key: 'repeat', kind: 'warn', text: phrase('repeat'), stage: 2 });
      return speak(tr('repeat', p.src), p.src);
    }
    const pl = s.patLang || 'hi-IN';
    await interpret('patient', text, pl, pl, false);
    if (yn === 'yes') {
      setChipState(p.keys, 'ok');
      rxList.current.push({ ...p.rx, voice: p.line.replace(tr('confirmQ', pl), '').trim() });
      pushMsg({ who: 'app', key: 'confirmed', kind: 'ok', text: phrase('confirmed'), stage: 2 });
      await speak(tr('confirmed', pl), pl);
    } else {
      markBad(p.keys.filter((k) => k !== 'med'));
      pushMsg({ who: 'app', key: 'notUnderstood', kind: 'alert', text: phrase('notUnderstood'), stage: 2 });
      await speak(tr('notUnderstood', s.docLang), s.docLang);
    }
  }

  const endConsult = () => {
    const s = st.current;
    // Edge case: the doctor ends before the patient confirmed the prescription.
    const open = chips.filter((c) => !c.warn && c.state !== 'ok');
    if (s.mode === 'live' && open.length && !endAsk) { setEndAsk(true); return; }
    setEndAsk(false);
    if (s.mode === 'demo') {
      runner.current?.cancel(); stopSpeaking(); setDemoOn(false);
      setSummary((x) => x || DEMO_SUMMARY); setView('end');
      return;
    }
    const pl = s.patLang || 'hi-IN';
    const meds = rxList.current.map((r) => ({ name: r.medicine, local: r.medicine, times: timesOfDay(r.perDay), food: r.food || null, days: r.days || null }));
    const fu = rxList.current.map((r) => r.followUp).find(Boolean) || null;
    setSummary({
      lang: pl,
      name: s.form.name,
      token: s.token,
      meds,
      extra: [],
      followUp: fu,
      allergy: allergyRef.current,
      voice: rxList.current.map((r) => r.voice).join(' '),
    });
    mic.current?.stop(); mic.current = null; setMicOn(false);
    setView('end');
  };

  const printToken = async () => {
    const n = String(Math.floor(Math.random() * 900) + 100);
    setToken(n);
    const l = st.current.patLang || 'hi-IN';
    const vars = { n, r: '4' };
    pushMsg({ who: 'app', key: 'tokenReady', kind: 'ok', text: phrase('tokenReady', vars), stage: 2 });
    setOrb('app');
    await speak(fmt(tr('tokenReady', l), vars), l);
    setOrb(null);
    mic.current?.pause(true);
    setMicOn(false);
  };

  const nextPatient = () => { stopAll(); resetAll(); };

  const playSummary = async () => {
    if (!summary?.voice) return;
    setOrb('patient');
    if (liveReady && mode === 'live') await speakLive(summary.voice, summary.lang, voiceOf(summary.lang));
    else await speakDemo(summary.voice, summary.lang, voiceOf(summary.lang), 'app', { enabled: voiceOn });
    setOrb(null);
  };

  // Simulated voice level in demo mode so the orb moves with speech.
  const [sim, setSim] = useState(0);
  useEffect(() => {
    if (mode === 'live' || !orb || paused) { setSim(0); return; }
    const t = setInterval(() => setSim((v) => v * 0.45 + Math.random() * (orb === 'warn' ? 0.9 : 0.7) * 0.55), 90);
    return () => clearInterval(t);
  }, [orb, mode, paused]);
  const level = mode === 'live' ? micLevel : sim;

  const surface = {
    names: mode === 'live' ? { patient: 'Patient', doctor: 'Doctor' } : DEMO_NAMES,
    view, mode, msgs, docLang, patLang: patLang || 'hi-IN', patDetected: Boolean(patLang), orb, level, chips, banner,
    form, setForm, token, f2f, setF2f, override, setOverride, micOn, busy, toggleMic, summary, liveReady,
    setPatLang: (l) => { setPatLang(l); st.current.patLang = l; },
    turn, tap, endAsk, onCancelEnd: () => setEndAsk(false), onCenter, onReplay,
    isPaused: mode === 'demo' ? paused : view === 'consult' && !micOn,
    onPrint: printToken, onEnd: endConsult, onNext: nextPatient, onPlay: playSummary, playing: orb === 'patient',
  };
  const player = {
    demoOn, paused, voiceOn, scene, beats, narration, finished, chapter,
    onToggle: togglePause,
    onMute: () => setVoiceOn((v) => !v),
    onRestart: () => startDemo(route === 'journey' ? 'journey' : route),
    onJump: (i) => startDemo('journey', i),
    onStart: () => startDemo(route === 'journey' ? 'journey' : route),
    onExit: () => go('home'),
  };

  return (
    <div className={`shell r-${route}`}>
      <Aurora who={route === 'home' ? null : orb} />
      {err && <div className="toast" role="alert">{err}</div>}

      {route === 'home' && <Home liveReady={liveReady} docLang={docLang} setDocLang={setDocLang} go={go} />}
      {route === 'journey' && <Journey s={surface} p={player} />}
      {route === 'kiosk' && <KioskPage s={surface} p={player} onDemo={() => startDemo('kiosk')} onLive={() => startLive('kiosk')} go={go} />}
      {route === 'desk' && <DeskPage s={surface} p={player} onDemo={() => startDemo('desk')} onLive={() => startLive('desk')} go={go} />}
      {route === 'phone' && <PhonePage s={{ ...surface, summary: summary || DEMO_SUMMARY }} fromQR={fromQR} go={go} />}
    </div>
  );
}
