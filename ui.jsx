import { useEffect, useRef, useState } from 'react';

// Colours for each state: [main, second, accent] in RGB.
const PALETTE = {
  idle: [[118, 112, 255], [32, 214, 186], [184, 128, 255]],
  listen: [[118, 112, 255], [32, 214, 186], [184, 128, 255]],
  doctor: [[98, 92, 255], [184, 128, 255], [120, 170, 255]],
  patient: [[22, 214, 182], [140, 246, 210], [40, 170, 255]],
  app: [[120, 116, 255], [36, 220, 190], [190, 140, 255]],
  warn: [[255, 166, 40], [255, 214, 120], [255, 112, 72]],
};
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Shared ticker so many canvases share one animation loop.
function useLerpedColors(whoRef) {
  const cur = useRef(PALETTE.idle.map((c) => [...c]));
  return () => {
    const target = PALETTE[whoRef.current || 'idle'] || PALETTE.idle;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cur.current[i][j] += (target[i][j] - cur.current[i][j]) * 0.06;
    return cur.current;
  };
}

// The voice orb: a fluid sphere of moving colour that swells with the voice.
export function Orb({ who, level = 0, size = 200 }) {
  const ref = useRef(null);
  const whoRef = useRef(who);
  const lvRef = useRef(level);
  whoRef.current = who;
  lvRef.current = level;
  const colors = useLerpedColors(whoRef);

  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pad = size * 0.4;
    const W = size + pad * 2;
    c.width = W * dpr;
    c.height = W * dpr;
    c.style.width = `${W}px`;
    c.style.height = `${W}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const blur = 'filter' in ctx;
    let lv = 0;
    let raf = 0;
    const t0 = performance.now();
    const blobs = [
      [0, 0.9, 1.3, 0.62],
      [1, 1.4, 0.7, 0.58],
      [2, 0.6, 1.9, 0.5],
      [0, 2.1, 1.1, 0.42],
      [1, 1.7, 2.3, 0.4],
    ];

    const draw = (now) => {
      const t = (now - t0) / 1000;
      const cur = colors();
      lv += ((lvRef.current || 0) - lv) * 0.2;
      const active = Boolean(whoRef.current);
      const cx = W / 2;
      const cy = W / 2;
      const R = (size / 2) * (1 + lv * 0.1 + (active ? 0 : 0.018 * Math.sin(t * 1.5)));
      ctx.clearRect(0, 0, W, W);

      // halo
      const g = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 1.75);
      g.addColorStop(0, rgba(cur[0], 0.42 + lv * 0.3));
      g.addColorStop(0.45, rgba(cur[1], 0.14 + lv * 0.16));
      g.addColorStop(1, rgba(cur[1], 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, W);

      // soft, slightly liquid outline
      ctx.save();
      ctx.beginPath();
      const N = 120;
      const amp = (0.01 + lv * 0.06) * R;
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * Math.PI * 2;
        const wob = (Math.sin(a * 3 + t * 2.1) * 0.5 + Math.sin(a * 5 - t * 1.7) * 0.3 + Math.sin(a * 2 + t * 0.9) * 0.2) * amp;
        const x = cx + Math.cos(a) * (R + wob);
        const y = cy + Math.sin(a) * (R + wob);
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = '#0c0b1d';
      ctx.fillRect(0, 0, W, W);
      if (blur) ctx.filter = `blur(${Math.max(2, size * 0.085)}px)`;
      ctx.globalCompositeOperation = 'lighter';
      const sp = 0.32 + lv * 1.1;
      blobs.forEach(([ci, fx, fy, rr], i) => {
        const x = cx + Math.cos(t * sp * fx + i) * R * 0.48;
        const y = cy + Math.sin(t * sp * fy + i * 1.7) * R * 0.48;
        const br = R * (rr + lv * 0.18);
        const rg = ctx.createRadialGradient(x, y, 0, x, y, br);
        rg.addColorStop(0, rgba(cur[ci], 0.95));
        rg.addColorStop(1, rgba(cur[ci], 0));
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, W);
      });
      if (blur) ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';

      // glass shading: light from the top left, depth at the bottom
      const sh = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.42, R * 0.02, cx, cy, R * 1.04);
      sh.addColorStop(0, 'rgba(255,255,255,0.75)');
      sh.addColorStop(0.18, 'rgba(255,255,255,0.14)');
      sh.addColorStop(0.62, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(6,5,22,0.55)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, W, W);
      const rim = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(0.85, 'rgba(255,255,255,0)');
      rim.addColorStop(1, rgba(cur[1], 0.5));
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, W, W);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      raf = reduced() ? 0 : requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return <canvas ref={ref} className="orb" style={{ margin: -size * 0.4 }} aria-hidden="true" />;
}

// A glowing voice line, drawn across the width of its box.
export function WaveLine({ who, level = 0, height = 90 }) {
  const ref = useRef(null);
  const whoRef = useRef(who);
  const lvRef = useRef(level);
  whoRef.current = who;
  lvRef.current = level;
  const colors = useLerpedColors(whoRef);

  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext('2d');
    let W = 0;
    const H = height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => {
      W = c.parentElement.clientWidth;
      c.width = W * dpr;
      c.height = H * dpr;
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c.parentElement);
    let lv = 0;
    let raf = 0;
    const t0 = performance.now();
    const draw = (now) => {
      const t = (now - t0) / 1000;
      const cur = colors();
      lv += ((lvRef.current || 0) - lv) * 0.15;
      ctx.clearRect(0, 0, W, H);
      const active = Boolean(whoRef.current);
      const lines = [
        [1, 0, 2.2, 0.9, 2],
        [0.7, 1.3, 3.1, 0.55, 1.5],
        [0.5, 2.6, 1.6, 0.35, 1.2],
      ];
      lines.forEach(([ampK, ph, freq, alpha, lw]) => {
        const grad = ctx.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, rgba(cur[0], 0));
        grad.addColorStop(0.25, rgba(cur[0], alpha));
        grad.addColorStop(0.5, rgba(cur[2], alpha));
        grad.addColorStop(0.75, rgba(cur[1], alpha));
        grad.addColorStop(1, rgba(cur[1], 0));
        ctx.strokeStyle = grad;
        ctx.lineWidth = lw;
        ctx.shadowColor = rgba(cur[1], 0.6);
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const amp = (active ? 6 + lv * 34 : 2.5) * ampK;
        for (let x = 0; x <= W; x += 4) {
          const u = x / W;
          const env = Math.pow(Math.sin(Math.PI * u), 2.2);
          const y = H / 2 + Math.sin(u * Math.PI * 2 * freq + t * (1.6 + ph) + ph) * amp * env + Math.sin(u * 23 + t * 4) * amp * 0.12 * env;
          if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
      raf = reduced() ? 0 : requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [height]);

  return <canvas ref={ref} className="waveline" aria-hidden="true" />;
}

// Coloured glow around the screen edge while someone is speaking.
export function EdgeGlow({ who }) {
  return <div className="edge" data-s={who || 'off'} aria-hidden="true"><i /><i /></div>;
}

// Slow moving colour fields in the background.
export function Aurora({ who }) {
  return <div className="aurora" data-s={who || 'idle'} aria-hidden="true"><i /><i /><i /></div>;
}

// Cycles through greetings in the languages Dubhashi speaks.
const HELLOS = [
  ['नमस्ते', 'Hindi'],
  ['ନମସ୍କାର', 'Odia'],
  ['নমস্কার', 'Bengali'],
  ['নমস্কাৰ', 'Assamese'],
  ['ನಮಸ್ಕಾರ', 'Kannada'],
];
export function Greeting() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % HELLOS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hello" aria-live="off">
      <span key={i} className="hello-w">{HELLOS[i][0]}</span>
      <small key={`l${i}`}>{HELLOS[i][1]}</small>
    </div>
  );
}

// Typing-style reveal for the newest caption.
export function Words({ text, animate }) {
  if (!animate) return <>{text}</>;
  return (text || '').split(' ').map((w, i) => (
    <span key={i} className="w" style={{ '--i': i }}>{w} </span>
  ));
}

// ---------- icons ----------
const I = (p) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} />
);
export const Check = () => <I><path d="M5 12.5l4.5 4.5L19 7.5" /></I>;
export const Sunrise = () => <I><path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v3M4.9 10.9l1.6 1.6M19.1 10.9l-1.6 1.6M2 14.5h2M20 14.5h2" /></I>;
export const Sun = () => <I><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></I>;
export const Moon = () => <I><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></I>;
export const Plate = () => <I><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3.5" /></I>;
export const Cal = () => <I><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></I>;
export const Play = () => <I><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" /></I>;
export const Wave = () => <I><path d="M3 12h2l2-5 3 10 3-14 3 12 2-3h3" /></I>;
export const Mic = () => <I><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></I>;
export const Swap = () => <I><path d="M7 7h12l-3-3M17 17H5l3 3" /></I>;
export const Phone = () => <I><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></I>;
export const Capsule = () => <I><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M9.7 8.7l4.6 6.6" /></I>;
export const Alert = () => <I><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></I>;
export const Drop = () => <I><path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z" /></I>;
export const Shield = () => <I><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z" /></I>;

// Orb that sizes itself to the space it is given.
export function OrbFit({ who, level = 0, k = 0.55, min = 56, max = 260 }) {
  const ref = useRef(null);
  const [size, setSize] = useState(min);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const next = Math.round(Math.max(min, Math.min(max, Math.min(r.width, r.height) * k)));
      setSize((s) => (Math.abs(s - next) > 3 ? next : s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [k, min, max]);
  return <div ref={ref} className="orbfit"><Orb who={who} level={level} size={size} /></div>;
}

export const Pause = () => <I><path d="M8 5v14M16 5v14" strokeWidth="2.6" /></I>;
export const Speaker = () => <I><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></I>;
export const Muted = () => <I><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></I>;
export const Restart = () => <I><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9" /></I>;
export const ArrowLeft = () => <I><path d="M19 12H5M11 6l-6 6 6 6" /></I>;
export const ArrowRight = () => <I><path d="M5 12h14M13 6l6 6-6 6" /></I>;
export const Hospital = () => <I><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></I>;
export const Ext = () => <I><path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" /></I>;
