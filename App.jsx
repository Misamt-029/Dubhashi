import { useEffect, useRef, useState } from 'react';
import { LANGS, PATIENT_LANGS, TREAT_AS, short, tr, phrase, yesNo, fmt } from './i18n.js';
import {
  api, checkLive, createMic, speakDemo, speakLive, prefetchVoice, stopSpeaking, pauseSpeaking, resumeSpeaking, blobToBase64, loadDemoAudio,
} from './voice.js';
import { createRunner, runJourney, kioskScene, deskScene, phoneScene, DEMO_SUMMARY, DEMO_NAMES } from './demo.js';
import { extractPrescription, extractAllergy, extractRegistration, readbackEnglish, timesOfDay } from './extract.js';
import { readSummaryFromUrl } from './summary.js';
import { Aurora } from './ui.jsx';
import { Home, Journey, KioskPage, DeskPage, PhonePage } from './screens.jsx';

const EMPTY_FORM = { name: '', age: '', lang: '', complaint: '', phone: '', phoneAsked: false, phoneTries: 0, phoneDone: false, dept: 'General OPD' };

// Reads a 10-digit mobile number from speech: digits, Devanagari digits or Hindi/English number words.
const NUMW = { 'शून्य': '0', 'ज़ीरो': '0', 'जीरो': '0', 'zero': '0', 'एक': '1', 'one': '1', 'दो': '2', 'two': '2', 'तीन': '3', 'three': '3', 'चार': '4', 'four': '4', 'पांच': '5', 'पाँच': '5', 'five': '5', 'छह': '6', 'छः': '6', 'छे': '6', 'six': '6', 'सात': '7', 'seven': '7', 'आठ': '8', 'eight': '8', 'नौ': '9', 'नो': '9', 'nine': '9' };
export function readPhone(...texts) {
  for (const t of texts) {
    let d = '';
    let dbl = false;
    const norm = (t || '').replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).toLowerCase();
    for (const w of norm.split(/[\s,.\-–।]+/)) {
      if (/^(डबल|double)$/.test(w)) { dbl = true; continue; }
      const v = /^\d+$/.test(w) ? w : NUMW[w];
      if (!v) continue;
      d += dbl ? v + v : v; dbl = false;
    }
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (/^[6-9]\d{9}$/.test(d)) return d;
  }
  return null;
}
const MIC_HELP = 'The microphone is blocked. Click the lock next to the web address, set Microphone to Allow, and try again. You can also type below.';
const START_WORDS = /(dubhashi|dubashi|दुभाषी|दुभाषि|ದುಭಾಷಿ|start|begin|शुरू|शुरु|ಶುರು|ಪ್ರಾರಂಭ)/i;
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

// Backup for a loud room or a shy speaker: type what you would have said.
function TypeBox({ onSend, busy }) {
  const [t, setT] = useState('');
  const send = (e) => { e.preventDefault(); if (!t.trim()) return; onSend(t); setT(''); };
  return (
    <form className="typebox" onSubmit={send}>
      <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Too noisy? Type instead" aria-label="Type instead of speaking" />
      <button type="submit" disabled={!t.trim() || busy}>Send</button>
    </form>
  );
}


// On-screen guide for whoever is testing: what to say at each step.
// Each line can be read aloud, or tapped to send it as if spoken.
const L = {
  kName: { who: 'patient', hi: 'मेरा नाम सुनीता देवी है, मैं उनतीस साल की हूँ।', ro: 'Mera naam Sunita Devi hai, main untees saal ki hoon.', en: 'My name is Sunita Devi, I am 29.' },
  kProb: { who: 'patient', hi: 'तीन दिन से पेट में दर्द है और रात को बुखार आता है।', ro: 'Teen din se pet mein dard hai aur raat ko bukhaar aata hai.', en: 'Stomach pain for 3 days, fever at night.' },
  kPhone: { who: 'patient', hi: 'मेरा नंबर नौ आठ सात छह पाँच चार तीन दो एक शून्य है।', ro: 'Mera number 98765 43210 hai.', en: 'My number is 98765 43210. (Or say "nahin" to skip.)' },
  yes: { who: 'patient', hi: 'हाँ, सही है।', ro: 'Haan, sahi hai.', en: 'Yes, that is right.' },
  dAsk: { who: 'doctor', en: 'Hello. What problem are you having?' },
  dPat: { who: 'patient', hi: 'तीन दिन से पेट में दर्द है और रात को बुखार आता है।', ro: 'Teen din se pet mein dard hai aur raat ko bukhaar aata hai.', en: 'Stomach pain for 3 days, fever at night.' },
  dAll: { who: 'patient', hi: 'हाँ, मुझे पेनिसिलिन से एलर्जी है।', ro: 'Haan, mujhe penicillin se allergy hai.', en: 'Yes, I am allergic to penicillin.' },
  dRx: { who: 'doctor', en: 'Take amoxicillin 500 mg three times a day after food for five days.', note: 'Amoxicillin is a penicillin, so Dubhashi warns the doctor first.' },
  dYes: { who: 'patient', hi: 'हाँ, समझ गई।', ro: 'Haan, samajh gayi.', en: 'Yes, I understood.' },
};
function guideFor({ route, view, form, token, msgs, chips, askYN, askAllergy }) {
  if (route === 'kiosk') {
    if (token) return { step: 'Done', title: 'Token printed', tip: 'Now take the patient to the doctor.', next: true };
    if (view === 'waiting') return { step: 'Start', title: 'A patient walks up', tip: 'They tap the big "Tap and speak" button. Dubhashi greets them in Hindi and asks their name.' };
    if (view !== 'register') return null;
    if (askYN) return { step: 'Step 4 of 4', title: 'Confirm the details', line: L.yes };
    if (!form.name) return { step: 'Step 1 of 4', title: 'Say your name and age', line: L.kName };
    if (!form.complaint) return { step: 'Step 2 of 4', title: 'Say what is wrong', line: L.kProb };
    return { step: 'Step 3 of 4', title: 'Say your mobile number', line: L.kPhone };
  }
  if (route === 'desk') {
    if (view === 'ready') return { step: 'Waiting', title: 'The doctor will start the visit', tip: 'Sit with the doctor. Dubhashi will greet you in Hindi.' };
    if (view !== 'consult') return null;
    const said = (who) => msgs.some((m) => m.who === who && m.stage === 2);
    if (askYN) return { step: 'Your turn', title: 'Confirm the medicine', line: L.dYes };
    if (askAllergy) return { step: 'Your turn', title: 'Answer about allergies', line: L.dAll };
    if (chips.some((c) => c.state === 'ok')) return { step: 'Done', title: 'Medicine confirmed', tip: 'The doctor taps End visit. The summary goes to your phone.' };
    const last = [...msgs].reverse().find((m) => m.who === 'doctor' || m.who === 'patient');
    if (said('doctor') && (!said('patient') || last?.who === 'doctor') && !chips.length) return { step: 'Your turn', title: 'Tell the doctor what is wrong', line: L.dPat };
    return { step: 'Doctor’s turn', title: 'Listen to the doctor', tip: 'The doctor speaks in Kannada or English. Dubhashi tells you in Hindi.' };
  }
  return null;
}
const allergySaid = (msgs) => msgs.some((m) => m.who === 'patient' && /allerg/i.test(m.text?.en || ''));

function Guide({ g, onUse, onDesk }) {
  const [open, setOpen] = useState(true);
  if (!g) return null;
  if (!open) return <button className="guide-pill" onClick={() => setOpen(true)}>Show guide</button>;
  const l = g.line;
  return (
    <aside className="guide" aria-live="polite">
      <header><span>{g.step}</span><button onClick={() => setOpen(false)} aria-label="Hide guide">Hide</button></header>
      <h4>{g.title}</h4>
      {g.tip && <p className="guide-tip">{g.tip}</p>}
      {l && (
        <div className={`guide-line ${l.who}`}>
          <small>{l.who === 'doctor' ? 'Doctor says (English or Kannada)' : 'Patient says (Hindi)'}</small>
          {l.hi && <b lang="hi">{l.hi}</b>}
          {l.ro && <i>“{l.ro}”</i>}
          <span>{l.hi ? l.en : <b>{l.en}</b>}</span>
          {l.note && <em>{l.note}</em>}
          <button onClick={() => onUse(l)}>🔊 Say it for me</button>
        </div>
      )}
      {g.next && <button className="guide-go" onClick={onDesk}>Go to the doctor's desk →</button>}
    </aside>
  );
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
  const docSpoke = useRef(null); // language the doctor last used
  const [askYN, setAskYN] = useState(false); // big Yes / No buttons for the patient
  const [askAllergy, setAskAllergy] = useState(false);
  const allergyAsked = useRef(false);
  const carry = useRef(null); // patient from the kiosk, carried to the desk
  const lastHeard = useRef(0);
  const inFlight = useRef(false); // one utterance at a time; chatter during processing is dropped
  const sess = useRef(0); // bumps on every reset, so old async steps stop instead of leaking into the next screen
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('dubhashi-theme') || 'dark'; } catch { return 'dark'; } });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('dubhashi-theme', theme); } catch {}
  }, [theme]);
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
    sess.current += 1;
    stopSpeaking();
    setMsgs([]); setChips([]); setForm(EMPTY_FORM); setToken(null); setBanner(null); setOrb(null);
    inFlight.current = false;
    setAskYN(false); setAskAllergy(false); allergyAsked.current = false; pending.current = null;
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
      const s0 = sess.current;
      mic.current?.pause(true);
      await speakLive(text, lang, voiceOf(lang));
      if (sess.current !== s0) throw new Error('stale');
      await new Promise((r) => setTimeout(r, 350));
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
      onUtterance: (blob) => { if (inFlight.current) return; inFlight.current = true; queue.current = queue.current.then(() => onUtterance(blob)).finally(() => { inFlight.current = false; }).catch((e) => { if (e?.message !== 'stale') setErr("That didn't go through. Please say it again, or type it below."); }); },
      onNoise: (noisy) => {
        if (st.current.view !== 'register' && st.current.view !== 'consult') return;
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

  // Fetch Dubhashi's fixed lines while the person is still getting ready,
  // so they play the instant they're needed. Also wakes up the translate service.
  const warmUp = (where) => {
    const l = st.current.patLang || 'hi-IN';
    const keys = where === 'kiosk' ? ['askName', 'askProblem', 'askPhone', 'phoneAgain', 'stillThere', 'tapYesNo']
      : ['intro', 'confirmed', 'tapYesNo', 'repeat'];
    prefetchVoice(keys.map((k) => [tr(k, l), l, 'app']));
    const first = (carry.current?.form?.name || '').split(' ')[0];
    if (where === 'desk' && first && l === 'hi-IN') prefetchVoice([[tr('intro', l).replace('नमस्ते!', `नमस्ते ${first} जी!`), l, 'app']]);
    if (where === 'desk') prefetchVoice([[tr('startHeard', st.current.docLang), st.current.docLang, 'app']]);
    api('translate', { text: 'Hello', source: 'en-IN', target: 'hi-IN' }).catch(() => {});
  };

  const startLive = async (where) => {
    stopAll();
    resetAll();
    warmUp(where);
    setMode('live'); st.current.mode = 'live';
    // The doctor's desk waits for the doctor to tap the button in the middle.
    if (where === 'desk') {
      const c = carry.current;
      if (c) {
        setForm(c.form); st.current.form = c.form;
        setToken(c.token); st.current.token = c.token;
        setPatLang(c.patLang); st.current.patLang = c.patLang;
      }
      setView('ready'); st.current.view = 'ready';
      // Listen for "Dubhashi, start" as well as the tap. If the mic is blocked, the tap still works.
      try { await startMic(); } catch { setMicOn(false); }
      return;
    }
    // Kiosk: wait for the next patient to tap the big button. Listening only starts then,
    // so chatter in a busy OPD hall doesn't trigger it.
    if (where === 'kiosk') { setView('waiting'); st.current.view = 'waiting'; return; }
    const v = 'register';
    setView(v); st.current.view = v;
    try {
      await startMic();
      const first = where === 'kiosk' ? 'askName' : 'askLang';
      pushMsg({ who: 'app', key: first, kind: 'info', text: phrase(first), stage: 2 });
      await speak(tr(first, 'hi-IN'), 'hi-IN');
    } catch (e) {
      if (e?.message === 'stale') return;
      setErr(MIC_HELP);
      setMicOn(false);
    }
  };

  // A patient taps "Tap and speak" at the kiosk.
  const beginKiosk = async () => {
    if (st.current.view !== 'waiting') return;
    setView('register'); st.current.view = 'register';
    try {
      await startMic();
      pushMsg({ who: 'app', key: 'askName', kind: 'info', text: phrase('askName'), stage: 2 });
      setOrb('app'); await speak(tr('askName', 'hi-IN'), 'hi-IN'); setOrb(null);
    } catch (e) {
      if (e?.message === 'stale') return;
      setErr(MIC_HELP);
      setMicOn(false);
    }
  };

  // Doctor taps the middle button: starts the session, then pauses and resumes it.
  const beginDesk = async () => {
    if (st.current.view !== 'ready') return;
    setView('consult'); st.current.view = 'consult';
    try {
      await startMic();
      const l = st.current.patLang || 'hi-IN';
      pushMsg({ who: 'app', key: 'intro', kind: 'info', text: phrase('intro'), stage: 2 });
      setTurn({ from: 'app', to: 'patient', phase: 'speaking' });
      setOrb('app');
      const first = (st.current.form?.name || '').split(' ')[0];
      const intro = first && l === 'hi-IN' ? tr('intro', l).replace('नमस्ते!', `नमस्ते ${first} जी!`) : tr('intro', l);
      await speak(intro, l);
      setOrb(null); setTurn(null);
    } catch (e) {
      if (e?.message === 'stale') return;
      setErr(MIC_HELP);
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
      setTurn({ from: 'app', to: 'doctor', phase: 'hearing' });
      const audio = await blobToBase64(blob);
      let r;
      try {
        r = await api('stt', { audio, mime: blob.type });
        setTurn(null);
      } catch {
        setTurn(null);
        setErr("Couldn't catch that. Please say it again, or type it below.");
        return;
      }
      await heard(r.transcript, r.language_code, r.language_probability);
    } finally {
      setBusy(false);
    }
  }

  // Typed input goes through the same path as speech. The script tells
  // us the language: Devanagari is the patient, Kannada script or English is the doctor.
  async function onTyped(text) {
    const t = (text || '').trim();
    if (!t) return;
    const lc = /[\u0C80-\u0CFF]/.test(t) ? 'kn-IN'
      : /[\u0900-\u097F]/.test(t) ? (st.current.patLang || 'hi-IN')
      : /[\u0B00-\u0B7F]/.test(t) ? 'od-IN'
      : /[\u0980-\u09FF]/.test(t) ? (st.current.patLang === 'as-IN' ? 'as-IN' : 'bn-IN')
      : 'en-IN';
    queue.current = queue.current.then(async () => {
      mic.current?.pause(true);
      setBusy(true);
      try { await heard(t, lc, 1); } finally { setBusy(false); if (micOn) mic.current?.pause(false); }
    }).catch((e) => { if (e?.message !== 'stale') setErr("That didn't go through. Please try again."); });
  }

  // "Say it for me" in the guide: the line is spoken aloud in that person's voice
  // (so everyone in the room hears it), then handled exactly like speech.
  function onSayForMe(line) {
    const text = line.hi || line.en;
    const lang = line.hi ? (st.current.patLang || 'hi-IN') : 'en-IN';
    const my = sess.current;
    queue.current = queue.current.then(async () => {
      mic.current?.pause(true);
      setBusy(true);
      try {
        setOrb(line.who);
        setTurn({ from: line.who, to: line.who === 'doctor' ? 'patient' : 'doctor', phase: 'speaking' });
        await speakLive(text, lang, voiceOf(lang), line.who);
        if (sess.current !== my) return;
        setOrb(null); setTurn(null);
        await heard(text, lang, 1);
      } finally { setBusy(false); if (sess.current === my && st.current.micOn !== false) mic.current?.pause(false); }
    }).catch((e) => { if (e?.message !== 'stale') setErr("That didn't go through. Please try again."); });
  }

  async function heard(rawText, rawLang, prob) {
    const s = st.current;
    {
      const text = (rawText || '').trim();
      if (!text || text.replace(/[\s.,!?।…-]/g, '').length < 2) return;
      if (/^(हम्म+|hmm+|उम्म+|umm+|अच्छा|आ+|ah+|oh+)[\s.,!?।]*$/i.test(text)) return;
      const lc = TREAT_AS[rawLang] || rawLang;
      const r = { language_probability: prob };
      lastHeard.current = Date.now();
      if (s.view === 'ready') {
        if (START_WORDS.test(text)) { await speak(tr('startHeard', s.docLang), s.docLang); await beginDesk(); }
        return;
      }
      if (s.view !== 'register' && s.view !== 'consult') return;

      const p = pending.current;
      if (p && p.type === 'allergy') {
        pending.current = null; setAskAllergy(false);
        const pl0 = s.patLang || 'hi-IN';
        if (yesNo(text) === 'no' || /^(no|नहीं|नही|कोई नहीं|kuch nahi|कुछ नहीं)/i.test(text)) {
          pushMsg({ who: 'patient', src: short(pl0), text: { [short(pl0)]: text }, stage: 2 });
          pushMsg({ who: 'app', key: 'noAllergy', kind: 'info', text: phrase('noAllergy'), stage: 2 });
        } else {
          await interpret('patient', text, lc === 'en-IN' ? 'en-IN' : pl0, pl0, true);
        }
        await startReadback(p.rx, pl0);
        return;
      }
      if (p) {
        const yn = yesNo(text);
        if (yn) { pending.current = null; setAskYN(false); await onAnswer(p, yn, text); return; }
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
      const src = lc === 'en-IN' ? 'en-IN' : who === 'doctor' ? s.docLang : pl;

      if (r.language_probability != null && r.language_probability < 0.5) {
        pending.current = { type: 'heard', who, text, src, pl };
        const q = `${tr('heardQ', src)} “${text}”?`;
        pushMsg({ who: 'app', key: 'heardQ', kind: 'warn', text: { [short(src)]: q, en: `Not sure. Checking with the ${who}: “${text}”`, kn: `ಖಚಿತವಿಲ್ಲ. ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತಿದೆ: “${text}”` }, stage: 2 });
        await speak(q, src);
        return;
      }
      await interpret(who, text, src, pl, true);
    }
  }

  async function interpret(who, text, src, pl, withVoice) {
    const s = st.current;
    const target = who === 'doctor' ? pl : s.view === 'register' ? 'en-IN' : s.docLang;
    const other = who === 'doctor' ? 'patient' : 'doctor';
    if (who === 'doctor') docSpoke.current = src;
    const id = pushMsg({ who, src: short(src), text: { [short(src)]: text }, stage: 1 });
    setOrb(who);
    setTurn({ from: who, to: other, phase: 'translating' });
    // Translate for the listener first and start loading the voice straight away;
    // the English line for the doctor's notes comes in alongside.
    const enP = short(src) === 'en' ? Promise.resolve(text) : tl(text, src, 'en-IN');
    const out = await tl(text, src, target);
    if (withVoice && !(who === 'patient' && s.view === 'register')) prefetchVoice([[out, target, 'app']]);
    updateMsg(id, { stage: 2, text: { [short(target)]: out } });
    const en = await enP;
    updateMsg(id, { stage: 2, text: { [short(target)]: out, en } });

    if (who === 'patient') {
      const al = extractAllergy(en);
      if (al) { allergyRef.current = al; addChips([{ k: 'allergy', en: `Allergy: ${al}`, p: `${tr('allergy', pl)}: ${al}`, warn: true }]); }
      if (s.view === 'register') { setOrb(null); await kioskNext(en, pl, text); return; }
    }
    if (withVoice) { setOrb('app'); setTurn({ from: who, to: other, phase: 'relaying' }); await speak(out, target); }
    setOrb(null);
    setTurn(null);

    if (/allerg|ಅಲರ್ಜಿ|एलर्जी/i.test(`${en} ${text}`)) allergyAsked.current = true;
    if (who === 'doctor' && s.view === 'consult') {
      const rx = extractPrescription(en);
      if (rx && !allergyAsked.current && !allergyRef.current) {
        // The doctor prescribed without asking about allergies: remind the doctor, then ask the patient.
        allergyAsked.current = true;
        const inEn = docSpoke.current === 'en-IN';
        pushMsg({ who: 'app', key: 'allergyRemind', kind: 'warn', text: phrase('allergyRemind'), stage: 2 });
        setOrb('warn'); await speak(tr('allergyRemind', inEn ? 'en-IN' : s.docLang), inEn ? 'en-IN' : s.docLang); setOrb(null);
        pending.current = { type: 'allergy', rx };
        setAskAllergy(true);
        pushMsg({ who: 'app', key: 'allergyAsk', kind: 'info', text: phrase('allergyAsk'), stage: 2 });
        setOrb('app'); await speak(tr('allergyAsk', pl), pl); setOrb(null);
        return;
      }
      if (rx) await startReadback(rx, pl);
    }
  }

  // Self-service kiosk: name and age, then the problem, then read it all
  // back. The token prints when the patient says yes.
  async function kioskNext(en, pl, raw) {
    const f = extractRegistration(en);
    const cur = st.current.form;
    const next = { ...cur };
    // Name from the Hindi itself ("मेरा नाम सुनीता देवी है"), then the English, then, after one retry, whatever she said.
    const hiName = (raw || '').match(/(?:नाम|naam)\s+(?:है\s+)?([^\s,।0-9]+(?:\s+[^\s,।0-9]+)?)\s*(?:है|हैं|hai|,|।|$)/i);
    const enName = (en || '').match(/\b(?:i am|i'm|myself|this is|my name is|name is|name's)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i);
    const ageAny = `${en} ${raw}`.match(/\b(\d{1,2})\s?(?:years?|yrs?|साल|वर्ष|saal)?\b/i);
    if (!cur.name) {
      const nm = f.name || (enName && enName[1]) || (hiName && hiName[1].replace(/\s*(?:मैं|main)$/i, ''));
      if (nm) next.name = nm;
      else if ((cur.nameTries || 0) >= 1) next.name = (raw || en).split(/[,।.]/)[0].trim().slice(0, 40);
      else next.nameTries = (cur.nameTries || 0) + 1;
    }
    if (!cur.age && (f.age || (ageAny && +ageAny[1] > 0 && +ageAny[1] < 100 && !readPhone(raw, en)))) next.age = f.age || ageAny[1];
    if (!next.lang) next.lang = LANGS[pl].name;
    if (!(f.name || f.age) && cur.name && !cur.complaint) next.complaint = en;
    // Mobile number: asked after the problem. Two tries, then the visit carries on without it.
    if (cur.phoneAsked && !cur.phone && !cur.phoneDone) {
      const ph = readPhone(raw, en);
      if (ph) next.phone = ph;
      else if (yesNo(raw) === 'no' || /no phone|don't have|नहीं है/i.test(`${raw} ${en}`)) next.phoneDone = true;
      else next.phoneTries = (cur.phoneTries || 0) + 1;
      if (!ph && next.phoneTries >= 2) next.phoneDone = true;
    }
    setForm(next);
    st.current.form = next;
    const ask = async (key) => {
      pushMsg({ who: 'app', key, kind: 'info', text: phrase(key), stage: 2 });
      setOrb('app'); await speak(tr(key, pl), pl); setOrb(null);
    };
    if (!next.name) return ask('askName');
    if (!next.complaint) return ask('askProblem');
    if (!next.phone && !next.phoneDone) {
      if (!cur.phoneAsked) { next.phoneAsked = true; setForm(next); st.current.form = next; return ask('askPhone'); }
      return ask('phoneAgain');
    }
    const english = `${next.name}${next.age ? `, ${next.age} years` : ''}. ${next.complaint}${next.phone ? ` Mobile ${next.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}.` : ''}`;
    const line = `${await tl(english, 'en-IN', pl)} ${tr('confirmQ', pl)}`;
    pushMsg({ who: 'app', key: 'readback', kind: 'readback', text: { [short(pl)]: line, en: `Reading back: ${english}`, kn: 'ವಿವರಗಳನ್ನು ರೋಗಿಗೆ ಓದಿ ಹೇಳಲಾಗುತ್ತಿದೆ.' }, stage: 2 });
    pending.current = { type: 'register' };
    setAskYN(true);
    setOrb('app'); await speak(line, pl); setOrb(null);
    nudge('register');
  }

  // Silence after a question: ask once more, gently, then point to the Yes / No buttons.
  const nudge = (type) => {
    const asked = Date.now();
    const s0 = sess.current;
    setTimeout(async () => {
      const s = st.current;
      if (sess.current !== s0 || s.mode !== 'live' || pending.current?.type !== type || lastHeard.current > asked) return;
      const l = s.patLang || 'hi-IN';
      pushMsg({ who: 'app', key: 'tapYesNo', kind: 'info', text: phrase('tapYesNo'), stage: 2 });
      setOrb('app'); await speak(tr('tapYesNo', l), l); setOrb(null);
    }, 12000);
  };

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
      const enAlert = `Please check. The patient said they are allergic to ${al}, and you prescribed ${rx.medicine}.`;
      const inEnglish = docSpoke.current === 'en-IN';
      setOrb('warn'); await speak(inEnglish ? enAlert : kn, inEnglish ? 'en-IN' : st.current.docLang); setOrb(null); setTurn(null);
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
    setAskYN(true);
    setOrb('app');
    await speak(line, pl);
    setOrb(null);
    nudge('readback');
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
      phone: s.form.phone || null,
    });
    carry.current = null;
    mic.current?.stop(); mic.current = null; setMicOn(false);
    setView('end');
  };

  const printToken = async () => {
    const n = String(Math.floor(Math.random() * 900) + 100);
    setToken(n);
    const l = st.current.patLang || 'hi-IN';
    const vars = { n, r: '4' };
    carry.current = { form: st.current.form, token: n, patLang: l };
    pushMsg({ who: 'app', key: 'tokenReady', kind: 'ok', text: phrase('tokenReady', vars), stage: 2 });
    setOrb('app');
    await speak(fmt(tr('tokenReady', l), vars), l);
    setOrb(null);
    mic.current?.pause(true);
    setMicOn(false);
  };

  const toDesk = () => { go('desk'); setTimeout(() => startLive('desk'), 0); };

  const nextPatient = () => {
    carry.current = null;
    // In live mode the kiosk goes straight back to waiting for the next patient.
    if (st.current.mode === 'live' && st.current.route === 'kiosk') { startLive('kiosk'); return; }
    stopAll(); resetAll();
  };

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

  const guideEl = mode === 'live' ? <Guide g={guideFor({ route, view, form, token, msgs, chips, askYN, askAllergy })} onUse={onSayForMe} onDesk={toDesk} /> : null;
  const surface = {
    guide: route === 'kiosk' ? guideEl : null,
    names: mode === 'live' ? { patient: 'Patient', doctor: 'Doctor' } : DEMO_NAMES,
    view, mode, msgs, docLang, patLang: patLang || 'hi-IN', patDetected: Boolean(patLang), orb, level, chips, banner,
    form, setForm, token, f2f, setF2f, override, setOverride, micOn, busy, toggleMic, summary, liveReady,
    setPatLang: (l) => { setPatLang(l); st.current.patLang = l; },
    turn, tap, endAsk, onCancelEnd: () => setEndAsk(false), onCenter, onReplay,
    isPaused: mode === 'demo' ? paused : view === 'consult' && !micOn,
    onToDesk: toDesk, onBeginKiosk: beginKiosk,
    askYN: mode === 'live' && askYN, onYN: onTyped,
    theme, onTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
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
      {mode === 'live' && (view === 'register' || view === 'consult') && (route === 'kiosk' || route === 'desk') && <TypeBox onSend={onTyped} busy={busy} />}
      {mode === 'live' && route === 'desk' && guideEl}

      {route === 'home' && <Home theme={theme} onTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} liveReady={liveReady} docLang={docLang} setDocLang={setDocLang} go={go} />}
      {route === 'journey' && <Journey s={surface} p={player} />}
      {route === 'kiosk' && <KioskPage s={surface} p={player} onDemo={() => startDemo('kiosk')} onLive={() => startLive('kiosk')} go={go} />}
      {route === 'desk' && <DeskPage s={surface} p={player} onDemo={() => startDemo('desk')} onLive={() => startLive('desk')} go={go} />}
      {route === 'phone' && <PhonePage s={{ ...surface, summary: summary || DEMO_SUMMARY }} fromQR={fromQR} go={go} />}
    </div>
  );
}
