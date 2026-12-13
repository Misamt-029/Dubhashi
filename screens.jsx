import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { LANGS, PATIENT_LANGS, DOCTOR_LANGS, short, tr, T } from './i18n.js';
import { summaryUrl } from './summary.js';
import { SCENES } from './demo.js';
import {
  Orb, OrbFit, WaveLine, EdgeGlow, Greeting, Words, Check, Sunrise, Sun, Moon, Plate, Cal, Play, Pause, Wave, Mic, Swap, Phone,
  Capsule, Alert, Drop, Shield, Speaker, Muted, Restart, ArrowLeft, ArrowRight, Hospital, Ext,
} from './ui.jsx';

export const DEPTS = ['General Medicine', 'Paediatrics', 'Orthopaedics', 'ENT', 'Gynaecology', 'Dermatology'];
export const ROOMS = { 'General Medicine': '4', Paediatrics: '2', Orthopaedics: '7', ENT: '5', Gynaecology: '3', Dermatology: '6' };
const NAME_BY_SHORT = Object.fromEntries(Object.values(LANGS).map((l) => [l.s, l.name]));
const deviceFor = (view) => (view === 'consult' || view === 'end' || view === 'ready' ? 'tablet' : view === 'summary' ? 'phone' : 'kiosk');

function LangTag({ lang, detected }) {
  return (
    <span className={`langtag ${detected ? 'yes' : ''}`}>
      {LANGS[lang]?.native}
      {detected && <Check />}
    </span>
  );
}

function Noise({ banner, lang }) {
  if (banner !== 'noise') return null;
  return <div className="noise" role="status"><Wave /> {tr('noise', lang)}</div>;
}

function edgeFor(s) {
  if (s.view === 'idle' || s.view === 'waiting' || s.view === 'end' || s.view === 'summary' || s.view === 'ready') return null;
  if (s.isPaused) return null;
  return s.orb || 'listen';
}

// Big Yes / No for a patient who can't or won't speak. Sits right under the question.
function YesNo({ onSay }) {
  return (
    <div className="yesno" role="group" aria-label="Answer yes or no">
      <span className="yn-hint">बोलिए, या दबाइए</span>
      <button className="yes" onClick={() => onSay('हाँ')}><Check /> हाँ <small>Yes</small></button>
      <button className="no" onClick={() => onSay('नहीं')}>✕ नहीं <small>No</small></button>
    </div>
  );
}

const ThemeBtn = ({ theme, onTheme, cls = '' }) => (
  <button className={`themebtn ${cls}`} onClick={onTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Switch light or dark mode">
    {theme === 'dark' ? <Sun /> : <Moon />}
  </button>
);

// ================= HOME =================
export function Home({ liveReady, docLang, setDocLang, go, theme, onTheme }) {
  const small = typeof window !== 'undefined' && window.innerWidth < 600;
  return (
    <main className="home">
      <nav className="topbar">
        <div className="brand"><span className="mark" /> Dubhashi <em>दुभाषी · ದುಭಾಷಿ</em></div>
        <span className="topright"><span className={`status ${liveReady ? 'live' : ''}`}><i />{liveReady ? 'Live voice ready' : 'Demo mode · no API key needed'}</span><ThemeBtn theme={theme} onTheme={onTheme} /></span>
      </nav>

      <section className="hero">
        <div className="hero-orb"><Orb who={null} size={small ? 160 : 230} /></div>
        <Greeting />
        <h1>Speak your pain in your language.<br /><span className="grad">Go home sure of your medicine.</span></h1>
        <p className="lede">A hands-free voice interpreter for hospitals in Karnataka, where many patients are migrant workers who don't speak Kannada.</p>
        <div className="cta">
          <button className="btn primary" onClick={() => go('journey')}><Play /> Watch Sunita's story</button>
          <button className="btn glass" onClick={() => go('kiosk')}><Mic /> Try it live</button>
        </div>
        <p className="hint">Story: 2 minutes, sound on · Live: start at the kiosk, an on-screen guide tells you what to say{liveReady ? '' : ' (live voice is off right now, the story still works)'}</p>
      </section>

      <section className="screens" aria-labelledby="screens-h">
        <header>
          <h2 id="screens-h">One visit, three screens</h2>
          <p>Each part runs on its own device. Open any of them on its own.</p>
        </header>
        <div className="screen-cards">
          <article>
            <div className="mini kiosk"><i /><b /></div>
            <span className="step-n">At reception</span>
            <h3>Reception kiosk</h3>
            <p>A touch-free screen at the OP counter. The patient says their name and problem in their own language, the form fills itself, and the token prints.</p>
            <button className="btn glass" onClick={() => go('kiosk')}>Open the kiosk <ArrowRight /></button>
          </article>
          <article>
            <div className="mini tablet"><i /></div>
            <span className="step-n">In the consultation room</span>
            <h3>Doctor's desk</h3>
            <p>A tablet or phone on the doctor's table. It listens to both people and interprets both ways, then reads the prescription back for the patient to confirm.</p>
            <button className="btn glass" onClick={() => go('desk')}>Open the doctor's desk <ArrowRight /></button>
          </article>
          <article>
            <div className="mini phone"><i /></div>
            <span className="step-n">On the way home</span>
            <h3>Patient's phone</h3>
            <p>Opens from a QR code with any camera. No app, no login. Medicines in the patient's language, with a voice note to replay.</p>
            <button className="btn glass" onClick={() => go('phone')}>Open the patient view <ArrowRight /></button>
          </article>
        </div>
      </section>

      <section className="langs" aria-label="Languages">
        <div className="langs-side">{PATIENT_LANGS.map((l) => <span key={l}>{LANGS[l].native}</span>)}</div>
        <span className="langs-swap"><Swap /></span>
        <div className="langs-side"><span>ಕನ್ನಡ</span><span>English</span></div>
      </section>
      <label className="doclang">
        Doctor speaks
        <select value={docLang} onChange={(e) => setDocLang(e.target.value)}>
          {DOCTOR_LANGS.map((l) => <option key={l} value={l}>{LANGS[l].name}</option>)}
        </select>
      </label>
      <footer className="foot"><Shield /> Interpreter only. Dubhashi never diagnoses or gives medical advice.</footer>
    </main>
  );
}

// ================= JOURNEY (guided demo) =================
const placeIcon = (i) => (i === 0 ? <KioskIcon /> : i === 1 ? <TabletIcon /> : <Phone />);

export function Journey({ s, p }) {
  const kind = deviceFor(s.view);
  const started = p.demoOn || p.finished;
  return (
    <main className="journey">
      <section className="j-screen">
        {kind === 'kiosk' && <KioskSurface s={s} />}
        {kind === 'tablet' && <DeskSurface s={s} />}
        {kind === 'phone' && <PhoneScene s={s} />}

        {p.chapter != null && <ChapterCard i={p.chapter} />}

        {!started && (
          <div className="overlay">
            <div className="ov-devices" aria-hidden="true">
              <div className="mini kiosk"><i /><b /></div>
              <span className="ov-arrow"><ArrowRight /></span>
              <div className="mini tablet"><i /></div>
              <span className="ov-arrow"><ArrowRight /></span>
              <div className="mini phone"><i /></div>
            </div>
            <h2>Follow Sunita through one hospital visit</h2>
            <p>You'll see the three screens she meets, one after another. Listen for three different voices:</p>
            <ul className="cast">
              <li className="c-patient"><i /><b>Sunita</b><span>Patient · speaks Hindi</span></li>
              <li className="c-doctor"><i /><b>Dr. Kavya</b><span>Doctor · speaks Kannada</span></li>
              <li className="c-app"><i /><b>Dubhashi</b><span>The interpreter · speaks to both</span></li>
            </ul>
            <button className="btn primary big" onClick={p.onStart}><Play /> Play the visit</button>
            <small className="ov-hint">About 2 minutes · turn your sound on</small>
          </div>
        )}
        {p.finished && !p.demoOn && (
          <div className="overlay done">
            <h2>That's the whole visit.</h2>
            <p>Open each screen on its own, or watch it again.</p>
            <div className="cta">
              <button className="btn primary" onClick={p.onRestart}><Restart /> Watch again</button>
              <a className="btn glass" href="#kiosk">Open the kiosk</a>
              <a className="btn glass" href="#desk">Open the doctor's desk</a>
            </div>
          </div>
        )}
      </section>
      <StoryBar p={p} started={started} />
    </main>
  );
}

function ChapterCard({ i }) {
  const sc = SCENES[i];
  const mini = ['kiosk', 'tablet', 'phone'][i];
  return (
    <div className="chapter" role="status">
      <div className={`mini ${mini}`} aria-hidden="true"><i />{mini === 'kiosk' && <b />}</div>
      <span className="ch-step">Screen {i + 1} of 3</span>
      <h2>{sc.title}</h2>
      <p className="ch-where">{sc.where}</p>
      <p className="ch-line">{sc.line}</p>
      <div className="ch-dots" aria-hidden="true">{SCENES.map((x, k) => <i key={x.key} className={k === i ? 'on' : k < i ? 'past' : ''} />)}</div>
    </div>
  );
}

function StoryBar({ p, started }) {
  const sc = SCENES[p.scene];
  return (
    <div className="storybar" role="region" aria-label="Story">
      <button className="nplay" onClick={p.demoOn ? p.onToggle : p.onStart} aria-label={p.demoOn && !p.paused ? 'Pause' : 'Play'}>
        {p.demoOn && !p.paused ? <Pause /> : <Play />}
      </button>
      {started && (
        <span className="place">
          <span className="place-ic">{placeIcon(p.scene)}</span>
          <span className="place-t"><b>{sc.place}</b><small>{p.paused ? 'Paused' : `${p.scene + 1} of 3`}</small></span>
        </span>
      )}
      <p className="caption" key={p.narration}>{started ? p.narration : 'Press play to follow one patient from the reception kiosk to the doctor, and home.'}</p>
      <div className="nbtns">
        <button className="nicon" onClick={p.onMute} aria-pressed={!p.voiceOn} title={p.voiceOn ? 'Turn sound off' : 'Turn sound on'}>
          {p.voiceOn ? <Speaker /> : <Muted />}
        </button>
        <button className="nicon" onClick={p.onRestart} title="Start from the beginning"><Restart /></button>
        <button className="nicon" onClick={p.onExit} title="Back to the start page"><Close /></button>
      </div>
    </div>
  );
}

function PhoneScene({ s }) {
  return (
    <div className="surface phonescene">
      <div className="ps-text">
        <span className="kicker"><Phone /> On the way home</span>
        <h2>Scan it, hear it, take medicines on time.</h2>
        <p>The QR code opens this page on Sunita's own phone. No app, no login. Everything is in Hindi, with a voice version she can replay.</p>
      </div>
      <div className="device-frame phone">
        <div className="df-screen"><PhoneSurface s={s} framed /></div>
        <div className="df-island" aria-hidden="true" />
      </div>
    </div>
  );
}

const KioskIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="15" rx="2" /><path d="M12 17.5v3M8 21h8" /></svg>
);
const TabletIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M18.5 12h.01" /></svg>
);
const Close = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

// ================= STANDALONE PAGES =================
function StaffBar({ title, s, p, onDemo, onLive, go }) {
  const idle = s.view === 'idle';
  return (
    <div className="staffbar" role="toolbar" aria-label={`${title} controls`}>
      <button className="sb-back" onClick={() => go('home')} title="All screens"><ArrowLeft /></button>
      <span className="sb-title">{title}</span>
      {idle && (
        <>
          <button className="sb-btn main" onClick={onDemo}><Play /> Play demo</button>
          <button className="sb-btn" onClick={onLive} disabled={!s.liveReady} title={s.liveReady ? '' : 'Add SARVAM_API_KEY to turn on live voice'}><Mic /> Start live</button>
        </>
      )}
      {!idle && s.mode === 'demo' && (
        <>
          {p.demoOn && (
            <button className="sb-btn" onClick={p.onToggle}>{p.paused ? <><Play /> Resume</> : <><Pause /> Pause</>}</button>
          )}
          <button className="sb-btn icon" onClick={p.onMute} title={p.voiceOn ? 'Turn sound off' : 'Turn sound on'}>{p.voiceOn ? <Speaker /> : <Muted />}</button>
          <button className="sb-btn" onClick={onDemo}><Restart /> Restart</button>
        </>
      )}
      {!idle && s.mode === 'live' && (
        <>
          {s.view === 'consult' && (
            <button className="sb-btn" onClick={() => s.setOverride({ auto: 'doctor', doctor: 'patient', patient: 'auto' }[s.override] || 'auto')} title="If Dubhashi mixes up who is speaking, fix it here">
              Speaker: {s.override === 'doctor' ? 'Doctor' : s.override === 'patient' ? 'Patient' : 'Auto'}
            </button>
          )}
          {(s.view === 'consult' || s.view === 'register') && (
            <button className="sb-btn" onClick={s.toggleMic}>{s.micOn ? <><Pause /> {s.busy ? 'Working…' : 'Pause mic'}</> : <><Mic /> Resume mic</>}</button>
          )}
          <button className="sb-btn" onClick={s.onNext}>Next patient</button>
        </>
      )}
      <ThemeBtn theme={s.theme} onTheme={s.onTheme} cls="sb-btn icon" />
    </div>
  );
}

export function KioskPage({ s, p, onDemo, onLive, go }) {
  return (
    <main className="solo">
      <KioskSurface s={s} />
      <StaffBar title="Reception kiosk" s={s} p={p} onDemo={onDemo} onLive={onLive} go={go} />
    </main>
  );
}

export function DeskPage({ s, p, onDemo, onLive, go }) {
  return (
    <main className="solo">
      <DeskSurface s={s} />
      <StaffBar title="Doctor's desk" s={s} p={p} onDemo={onDemo} onLive={onLive} go={go} />
    </main>
  );
}

export function PhonePage({ s, fromQR, go }) {
  return (
    <main className="solo phone-solo">
      <div className="phone-col"><PhoneSurface s={s} /></div>
      {!fromQR && (
        <button className="btn ghost back-home" onClick={() => go('home')}><ArrowLeft /> All screens</button>
      )}
    </main>
  );
}

// ================= KIOSK SURFACE =================
export function KioskSurface({ s }) {
  const { msgs, orb, level, patLang, docLang, form, setForm, token, mode, banner, view } = s;
  const waiting = view === 'waiting';
  const idle = view === 'idle' || waiting;
  const last = msgs[msgs.length - 1];
  const detected = Boolean(form.lang) || msgs.some((m) => m.who === 'patient' && m.stage === 2);
  const done = Boolean(token);
  const room = '4';

  const row = (k, label, kn, multi) => (
    <label className={`frow ${form[k] ? 'filled' : ''}`} key={k}>
      <span className="flabel">{label}<i>{kn}</i></span>
      {multi ? (
        <textarea rows={2} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} readOnly={mode === 'demo'} />
      ) : (
        <input value={form[k]} inputMode={k === 'phone' ? 'numeric' : undefined} placeholder={k === 'phone' && mode === 'live' ? 'Said aloud, or typed by staff' : undefined} onChange={(e) => setForm((f) => ({ ...f, [k]: k === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value }))} readOnly={mode === 'demo'} />
      )}
      <span className="fstate">{form[k] ? <Check /> : <Mic />}</span>
    </label>
  );

  return (
    <div className="surface">
      <EdgeGlow who={edgeFor(s)} />
      <div className={`kio ${idle ? 'is-idle' : ''} ${done ? 'is-done' : ''}`}>
      <header className="k-top">
        <span className="k-hosp"><Hospital /> District Hospital, Bengaluru</span>
        <span className="k-title">OP registration · ಒಪಿ ನೋಂದಣಿ</span>
      </header>

      {idle ? (
        <div className="k-idle">
          {waiting ? (
            <button className="k-start" onClick={s.onBeginKiosk} aria-label="Tap and speak">
              <span className="k-orb"><OrbFit who={null} k={0.62} max={340} /></span>
              <span className="k-start-pill"><Mic /> दबाइए और बोलिए <small>Tap and speak</small></span>
            </button>
          ) : (
            <div className="k-orb"><OrbFit who={null} k={0.8} max={460} /></div>
          )}
          <Greeting />
          <div className="k-just">
            {['hi', 'od', 'bn', 'as'].map((l) => <p key={l}>{(waiting ? T.tapToTalk : T.justSpeak)[l]}</p>)}
          </div>
        </div>
      ) : (
        <>
          <div className="k-voice">
            <div className="k-orb"><OrbFit who={orb} level={level} k={0.78} max={400} /></div>
            <div className="k-wave"><WaveLine who={orb} level={level} height={60} /></div>
            <div className="k-cap">
              {!last ? (
                <p className="k-sub">Listening…</p>
              ) : last.who === 'app' ? (
                (last.key === 'askName' || last.key === 'askLang') && !detected ? (
                  <div className="k-ask">{PATIENT_LANGS.map((l) => <p key={l}>{T[last.key][short(l)]}</p>)}</div>
                ) : (
                  <>
                    <span className="k-who app"><i />Dubhashi</span>
                    <p className="k-big"><Words key={last.id} text={last.text[short(patLang)] || last.text.en} animate /></p>
                  </>
                )
              ) : (
                <>
                  <span className="k-who patient"><i />{s.names.patient}</span>
                  <p className="k-big"><Words key={last.id} text={last.text[last.src]} animate /></p>
                  {last.stage === 2 ? (
                    last.text[short(docLang)] && <p className="k-sub">{last.text[short(docLang)]}</p>
                  ) : (
                    <p className="shimmer">Filling the form…</p>
                  )}
                </>
              )}
            </div>
            {s.askYN && <YesNo onSay={s.onYN} />}
            <div className="k-meta">
              {detected && <LangTag lang={patLang} detected />}
              <Noise banner={banner} lang={patLang} />
            </div>
          </div>

          <div className="k-form">
            {s.guide}
            {done ? (
              <div className="ticket">
                <div className="tk-main"><span>OP token</span><b>{token}</b></div>
                <div className="tk-side">
                  <span>General OPD</span>
                  <span>{tr('goToRoom', patLang)} {room} · ಕೊಠಡಿ {room}</span>
                  <span className="printed"><Check /> Printed</span>
                </div>
                <div className="barcode" />
                {mode === 'live' && <div className="tk-actions"><button className="btn primary tk-btn" onClick={s.onToDesk}>Go to the doctor →</button><button className="btn glass tk-btn" onClick={s.onNext}>Next patient</button></div>}
              </div>
            ) : (
              <div className="regform">
                <header>
                  <h2>Patient details</h2>
                  <span className={`filling ${orb === 'patient' || orb === 'app' ? 'on' : ''}`}><i />Filled by voice</span>
                </header>
                <div className="frows">
                  {row('name', 'Name', 'ಹೆಸರು')}
                  {row('age', 'Age', 'ವಯಸ್ಸು')}
                  {row('lang', 'Language', 'ಭಾಷೆ')}
                  {row('complaint', 'Complaint', 'ಸಮಸ್ಯೆ', true)}
                  {(mode === 'live' || form.phone) && row('phone', 'Mobile', 'ಮೊಬೈಲ್')}
                </div>
                <p className="k-note"><Check /> The token prints when the patient says the details are right.</p>
              </div>
            )}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

// ================= DESK SURFACE =================
function Line({ m, side, langS, now, names, onReplay, sideLang }) {
  const own = m.who === side;
  const isApp = m.who === 'app';
  const waiting = !own && !isApp && m.stage < 2;
  const text = own ? m.text[m.src] : (m.text[langS] ?? m.text.en ?? '');
  const name = isApp ? 'Dubhashi' : names[m.who];
  let note = '';
  if (isApp) note = side === 'doctor' ? 'interpreter · note for you' : 'interpreter · speaking to you';
  else if (own) note = 'you said';
  else if (m.stage === 2) note = `said in ${NAME_BY_SHORT[m.src] || ''}, here in ${NAME_BY_SHORT[langS] || ''}`;
  let gloss = null;
  if (side === 'doctor' && langS !== 'en' && m.stage === 2 && m.text.en && m.src !== 'en') gloss = m.text.en;
  if (side === 'doctor' && langS === 'en' && !own && !isApp && m.stage === 2) gloss = m.text[m.src];
  const canReplay = now && !own && !waiting && text && onReplay;
  return (
    <div className={`line ${now ? 'now' : 'past'} w-${m.who} k-${m.kind || 'none'} ${own ? 'own' : ''}`}>
      <div className="ltag"><i /><b>{name}</b>{note && <em>{note}</em>}</div>
      {waiting ? <div className="shimmer">Dubhashi is putting it in {NAME_BY_SHORT[langS]}…</div> : <div className="ltxt"><Words text={text} animate={now} /></div>}
      {gloss && !waiting && <div className="lgloss">{gloss}</div>}
      {canReplay && (
        <button className="replay" onClick={() => onReplay(text, sideLang)} title="Hear it again"><Speaker /> Hear again</button>
      )}
    </div>
  );
}

function Stage({ msgs, side, lang, detected, reverse, names, onReplay }) {
  const items = msgs.slice(-4);
  const s = short(lang);
  const list = items.map((m, i) => {
    const now = i === items.length - 1;
    if (side === 'patient' && m.key === 'askLang' && !detected) {
      return (
        <div key={m.id} className={`line ${now ? 'now' : 'past'} w-app k-info`}>
          <div className="ltag"><i /><b>Dubhashi</b><em>interpreter</em></div>
          <div className="ltxt">{T.askLang.hi}</div>
          <div className="multi">{['od', 'bn', 'as'].map((k) => <span key={k}>{T.askLang[k]}</span>)}</div>
        </div>
      );
    }
    return <Line key={m.id} m={m} side={side} langS={s} now={now} names={names} onReplay={onReplay} sideLang={lang} />;
  });
  return (
    <div className={`dstage ${reverse ? 'rev' : ''}`}>
      {msgs.length === 0 ? <div className="stage-empty">{side === 'doctor' ? 'Nothing said yet.' : ''}</div> : reverse ? list.reverse() : list}
    </div>
  );
}

function RxStrip({ chips, side, lang }) {
  if (!chips.length) return null;
  const items = chips.filter((c) => !c.warn);
  const confirmed = items.length > 0 && items.every((c) => c.state === 'ok');
  return (
    <div className={`rx ${confirmed ? 'done' : ''}`}>
      <div className="rx-h">
        <Capsule />
        {side === 'doctor' ? (confirmed ? 'Confirmed by patient' : 'Prescription check') : tr('yourMeds', lang)}
      </div>
      <div className="rx-items">
        {chips.map((c, i) => (
          <span key={c.k} className={`rx-i ${c.state} ${c.warn ? 'warn' : ''}`} style={{ '--i': i }}>
            <i className="dot">{c.state === 'ok' ? <Check /> : c.warn ? <Alert /> : null}</i>
            {side === 'doctor' ? c.en : c.p}
          </span>
        ))}
      </div>
    </div>
  );
}

function Controls({ s }) {
  if (s.endAsk) {
    return (
      <div className="controls ask" role="alertdialog" aria-label="End the visit?">
        <span className="ask-t"><Alert /> The patient hasn't confirmed the medicines yet.</span>
        <button onClick={s.onCancelEnd}>Keep going</button>
        <button className="end" onClick={s.onEnd}>End anyway</button>
      </div>
    );
  }
  return (
    <div className="controls" role="toolbar" aria-label="Doctor controls">
      {s.view === 'consult' && <button className={`end ${s.tap === 'end' ? 'tapping' : ''}`} onClick={s.onEnd}>End visit<TapHint on={s.tap === 'end'} /></button>}
    </div>
  );
}

// A finger and ripple that show where the doctor taps, in the demo.
function TapHint({ on }) {
  if (!on) return null;
  return (
    <span className="taphint" aria-hidden="true">
      <i className="ripple" />
      <svg viewBox="0 0 24 24" width="30" height="30"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l4.4.9a2 2 0 0 1 1.6 2.2l-.6 4.3A3 3 0 0 1 14.4 20H11a3 3 0 0 1-2.4-1.2l-3-4a1.5 1.5 0 0 1 2.3-1.9L9 14.5" fill="#fff" stroke="#0b0a18" strokeWidth="1.3" strokeLinejoin="round" /></svg>
    </span>
  );
}

// Who is talking to whom right now, in plain words.
function TurnLine({ s }) {
  const { turn, names, orb, isPaused, view } = s;
  const nm = (w) => (w === 'app' ? 'Dubhashi' : names[w]);
  let text = 'Listening to both of you';
  let cls = 'idle';
  if (view === 'ready') { text = 'Tap, or say "Dubhashi, start"'; cls = 'ready'; }
  else if (isPaused) { text = 'Paused. Not listening'; cls = 'paused'; }
  else if (orb === 'warn') { text = 'Too noisy to hear clearly'; cls = 'warn'; }
  else if (turn) {
    cls = turn.from;
    if (turn.phase === 'hearing') { text = 'Got it. Working out what was said…'; cls = 'app'; }
    else if (turn.from === 'app') text = turn.phase === 'checking' ? `Dubhashi is checking with ${nm(turn.to)}` : `Dubhashi is speaking to ${nm(turn.to)}`;
    else if (turn.phase === 'speaking') text = `${nm(turn.from)} is speaking`;
    else if (turn.phase === 'translating') { text = `Dubhashi is translating for ${nm(turn.to)}`; cls = 'app'; }
    else { text = `Dubhashi is telling ${nm(turn.to)}`; cls = 'app'; }
  }
  return <div className={`turnline t-${cls}`} aria-live="polite"><i />{text}</div>;
}

function PatientCard({ form, token }) {
  if (!form.name) return <div className="pcard empty"><span className="pav">?</span><div><b>New patient</b><small>Language is detected when they speak</small></div></div>;
  return (
    <div className="pcard">
      <span className="pav">{form.name.charAt(0)}</span>
      <div>
        <b>{form.name}{form.age && <em> · {form.age}</em>}</b>
        <small>{token && `Token ${token} · `}{form.complaint}</small>
      </div>
      <span className="pfrom">From reception kiosk</span>
    </div>
  );
}

export function DeskSurface({ s }) {
  const { view, msgs, docLang, patLang, patDetected, orb, level, chips, banner, f2f, form, token, turn, names } = s;
  if (view === 'end' && s.summary) return <div className="surface desk"><DeskEnd s={s} /></div>;
  if (view !== 'consult' && view !== 'ready') {
    return (
      <div className="surface desk is-idle">
        <div className="d-idle">
          <div className="d-idle-orb"><OrbFit who={null} k={0.6} max={200} /></div>
          <h2>Ready for the next patient</h2>
          <p>Place the device between you and the patient. Dubhashi listens to both of you.</p>
        </div>
      </div>
    );
  }
  const ready = view === 'ready';
  const detected = patDetected || msgs.some((m) => m.who === 'patient');
  // Which half is active: the speaker's half while they talk, the listener's half while Dubhashi relays.
  let active = null;
  if (turn) active = turn.phase === 'speaking' && turn.from !== 'app' ? turn.from : turn.to;
  const role = (w) => (active ? (active === w ? 'active' : 'quiet') : '');
  const halfState = (w) => {
    if (!turn) return null;
    if (turn.from === w && turn.phase === 'speaking') return 'Speaking';
    if (turn.to === w && (turn.phase === 'relaying' || turn.from === 'app')) return 'Hearing it now';
    if (turn.to === w && turn.phase === 'translating') return 'Translation coming';
    return null;
  };
  return (
    <div className={`surface desk ${f2f ? 'f2f' : ''} ${ready ? 'is-ready' : ''} ${s.isPaused ? 'is-paused' : ''}`}>
      <EdgeGlow who={edgeFor(s)} />
      <header className="d-top">
        <PatientCard form={form} token={token} />
        <Controls s={s} />
      </header>
      <div className="d-body">
        <section className={`half doctor ${role('doctor')}`}>
          <div className="hd">
            <span className="badge d">{names.doctor}</span><span className="role-note">Doctor's side</span><LangTag lang={docLang} />
            {halfState('doctor') && <span className="hstate">{halfState('doctor')}</span>}
          </div>
          <Stage msgs={msgs} side="doctor" lang={docLang} detected={detected} names={names} onReplay={s.onReplay} />
          <RxStrip chips={chips} side="doctor" lang={docLang} />
        </section>
        <div className="seam">
          <div className="seam-wave"><WaveLine who={orb} level={level} height={90} /></div>
          <button className={`center ${ready ? 'is-ready' : ''} ${s.tap === 'start' ? 'tapping' : ''}`} onClick={s.onCenter} aria-label={ready ? 'Start the conversation' : s.isPaused ? 'Resume listening' : 'Pause listening'}>
            <span className="center-orb"><OrbFit who={ready || s.isPaused ? null : orb} level={level} k={0.95} min={52} max={104} /></span>
            <span className="center-ic">{ready ? <Mic /> : s.isPaused ? <Play /> : null}</span>
            <TapHint on={s.tap === 'start'} />
          </button>
          <TurnLine s={s} />
        </div>
        <section className={`half patient ${role('patient')}`}>
          <div className="hd">
            <span className="badge p">{names.patient}</span><span className="role-note">Patient's side</span><LangTag lang={patLang} detected={detected} />
            {halfState('patient') && <span className="hstate">{halfState('patient')}</span>}
            <Noise banner={banner} lang={patLang} />
          </div>
          {s.isPaused && <div className="pausednote">{tr('paused', patLang)}</div>}
          {s.askYN && <YesNo onSay={s.onYN} />}
          <Stage msgs={msgs} side="patient" lang={patLang} detected={detected} reverse names={names} onReplay={s.onReplay} />
          <RxStrip chips={chips} side="patient" lang={patLang} />
        </section>
        {ready && (
          <div className="ready-hint">
            <b>Doctor: tap the middle button, or say "Dubhashi, start".</b>
            <span>Dubhashi will introduce itself to {names.patient === 'Patient' ? 'the patient' : names.patient} and then listen to both of you.</span>
          </div>
        )}
      </div>
    </div>
  );
}

function DeskEnd({ s }) {
  const { summary } = s;
  const [qr, setQr] = useState('');
  const url = summaryUrl(summary);
  useEffect(() => {
    QRCode.toDataURL(url, { errorCorrectionLevel: 'L', margin: 1, width: 560, color: { dark: '#0B0A18', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [url]);
  const l = summary.lang;
  const ph = summary.phone;
  const wa = `https://wa.me/${ph ? `91${ph}` : ''}?text=${encodeURIComponent(`${tr('yourMeds', l)}: ${url}`)}`;
  return (
    <div className="d-end">
      <div className="qrframe">
        <div className="qrtile">{qr ? <img src={qr} alt="QR code for the patient's medicine summary" /> : <div className="qrph" />}</div>
      </div>
      <div className="d-end-text">
        <span className="kicker"><Check /> Visit complete · confirmed by voice</span>
        <h2>{tr('scan', l)}</h2>
        <p className="end-en">Show this to the patient. Their phone camera opens the summary in {LANGS[l]?.name}, with a voice version. Nothing is stored on a server.</p>
        <ul className="end-facts">
          {summary.name && <li><span>Patient</span><b>{summary.name}</b></li>}
          {summary.token && <li><span>Token</span><b>{summary.token}</b></li>}
          {ph && <li><span>Mobile</span><b>{ph.slice(0, 5)} {ph.slice(5)}</b></li>}
          <li><span>Medicines</span><b>{summary.meds.length}</b></li>
          <li><span>Language</span><b>{LANGS[l]?.native}</b></li>
        </ul>
        <div className="cta left">
          <a className="btn glass" href={url} target="_blank" rel="noreferrer"><Ext /> Patient view</a>
          <a className={`btn ${ph ? 'primary' : 'glass'}`} href={wa} target="_blank" rel="noreferrer">{ph ? `Send to ${ph.slice(0, 5)} ${ph.slice(5)} on WhatsApp` : 'Send on WhatsApp'}</a>
          {s.mode === 'live' && <button className="btn primary" onClick={s.onNext}>Next patient</button>}
        </div>
      </div>
    </div>
  );
}

// ================= PHONE SURFACE =================
const SLOT_ICON = { morning: <Sunrise />, afternoon: <Sun />, night: <Moon /> };

export function PhoneSurface({ s, framed }) {
  const sum = s.summary;
  if (!sum) return <div className="surface phone" />;
  return (
    <div className={`surface phone ${framed ? 'framed' : ''}`}>
      <SummaryBody s={sum} onPlay={s.onPlay} playing={s.playing} />
    </div>
  );
}

function splitDose(name) {
  const m = (name || '').match(/^(.*?)\s*(\d+(?:\.\d+)?\s?(?:mg|ml|mcg|g))$/i);
  return m ? [m[1], m[2]] : [name, ''];
}

export function SummaryBody({ s, onPlay, playing }) {
  const l = s.lang;
  const first = s.localName || (s.name || '').split(' ')[0];
  const date = new Date().toLocaleDateString(l, { day: 'numeric', month: 'long' });
  return (
    <div className="sb">
      <header className="sb-h">
        <span className="sb-hosp"><Hospital /> {s.hospital || 'District Hospital'}</span>
        <h2>{first ? `${tr('hello', l)}, ${first}${l === 'hi-IN' ? ' जी' : ''}` : tr('yourMeds', l)}</h2>
        <p className="sb-sub">{[s.doctor, date].filter(Boolean).join(' · ')}</p>
      </header>

      <button className={`listen ${playing ? 'on' : ''}`} onClick={onPlay}>
        <span className="lp">{playing ? <Wave /> : <Play />}</span>
        <span className="lt"><b>{tr('listen', l)}</b><small>{tr('listenSub', l)}</small></span>
        <span className="bars" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</span>
      </button>

      <h3 className="sb-sec">{tr('yourMeds', l)}</h3>
      {s.meds.length === 0 && <div className="sb-empty">{tr('noMeds', l)}</div>}
      {s.meds.map((m, i) => {
        const [nm, dose] = splitDose(m.local || m.name);
        return (
          <article key={i} className="medcard">
            <div className="med-top">
              <span className="med-ic"><Capsule /></span>
              <div className="med-name"><h4>{nm}</h4>{dose && <span>{dose}</span>}</div>
            </div>
            <div className="track" role="list">
              {['morning', 'afternoon', 'night'].map((t) => (
                <div key={t} role="listitem" className={`slot ${m.times.includes(t) ? 'on' : ''} s-${t}`}>
                  <span className="slot-ic">{SLOT_ICON[t]}</span>
                  <b>{tr(t, l)}</b>
                </div>
              ))}
            </div>
            <div className="facts">
              {m.food && <span><Plate /> {tr(m.food === 'after' ? 'afterFood' : 'beforeFood', l)}</span>}
              {m.days && <span><Cal /> {m.days} {tr('forDays', l)}</span>}
            </div>
          </article>
        );
      })}

      {(s.extra?.length > 0 || s.followUp || s.allergy) && (
        <div className="infolist">
          {s.allergy && (
            <div className="irow warn">
              <span className="iic"><Alert /></span>
              <div><b>{tr('allergy', l)}: {s.allergy}</b><small>{tr('tellDoctors', l)}</small></div>
            </div>
          )}
          {s.extra?.map((x, i) => (
            <div key={i} className="irow">
              <span className="iic"><Drop /></span>
              <div><b>{x}</b><small>{tr('alsoDo', l)}</small></div>
            </div>
          ))}
          {s.followUp && (
            <div className="irow">
              <span className="iic"><Cal /></span>
              <div><b>{s.followUp} {tr('ifNotBetter', l)}</b><small>{tr('nextVisit', l)}</small></div>
            </div>
          )}
        </div>
      )}
      <p className="sb-note"><Shield /> {tr('note', l)}</p>
      {l !== 'en-IN' && <p className="sb-note en">{T.note.en}</p>}
    </div>
  );
}
