// Synthesised UI sounds (Web Audio API, no audio files). Browsers only allow audio after a user
// gesture, so the AudioContext is created by unlock() on the first pointerdown/keydown.
// Preference is stored in localStorage ("sfx" = "on" | "off"), default on.

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let on = true;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  on = localStorage.getItem("sfx") !== "off";
}

export function unlock() {
  load();
  if (!on) return;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.7;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

/** Store for useSyncExternalStore (the sound toggle). */
export const soundStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  get() {
    load();
    return on;
  },
  server: () => true,
  toggle() {
    load();
    on = !on;
    localStorage.setItem("sfx", on ? "on" : "off");
    listeners.forEach((f) => f());
    if (on) {
      unlock();
      setTimeout(sfx.success, 30);
    }
  },
};

/**
 * Runs fn with a running AudioContext. Inside a user gesture (click, key press, 3D key press)
 * a still-starting context is resumed and the sound plays a few ms later instead of being
 * dropped. Outside a gesture (hover, scroll) it plays only once audio is already running,
 * so nothing queues up and fires all at once on the first click.
 */
function withCtx(fn: (c: AudioContext, o: GainNode) => void) {
  load();
  if (!on) return;
  const gesture = navigator.userActivation?.isActive ?? false;
  if (!ctx && gesture) unlock();
  if (!ctx || !out) return;
  const [c, o] = [ctx, out];
  if (c.state === "running") fn(c, o);
  else if (gesture) void c.resume().then(() => fn(c, o));
}

type Tone = { f: number; to?: number; type?: OscillatorType; dur: number; vol: number; delay?: number; lp?: number };
function tone(opts: Tone) {
  withCtx((c, out) => playTone(c, out, opts));
}
function playTone(c: AudioContext, out: GainNode, { f, to, type = "sine", dur, vol, delay = 0, lp }: Tone) {
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let tail: AudioNode = o.connect(g);
  if (lp) {
    const flt = c.createBiquadFilter();
    flt.frequency.value = lp;
    tail = tail.connect(flt);
  }
  tail.connect(out);
  o.start(t);
  o.stop(t + dur + 0.03);
}

type Noise = { dur: number; vol: number; from: number; to: number; q?: number; delay?: number };
function noise(opts: Noise) {
  withCtx((c, out) => playNoise(c, out, opts));
}
function playNoise(c: AudioContext, out: GainNode, { dur, vol, from, to, q = 1, delay = 0 }: Noise) {
  if (!noiseBuf) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(out);
  src.start(t);
  src.stop(t + dur + 0.03);
}

// rate limits so fast pointer movement never machine-guns a sound
const last: Record<string, number> = {};
const gate = (k: string, ms: number) => {
  const now = performance.now();
  if (now - (last[k] ?? 0) < ms) return false;
  last[k] = now;
  return true;
};
const vary = (f: number) => f * (0.96 + Math.random() * 0.08); // tiny pitch jitter feels organic

const key = (i: number) => {
  const f = [523.25, 659.25, 783.99][i] ?? 600; // C5 E5 G5
  tone({ f, type: "square", dur: 0.09, vol: 0.045, lp: 2400 });
  tone({ f: f * 2, type: "square", dur: 0.08, vol: 0.03, delay: 0.06, lp: 2400 });
  tone({ f: 150, to: 60, dur: 0.08, vol: 0.12 }); // mechanical thunk
};

export const sfx = {
  /** soft tick when the pointer enters something interactive */
  hover() {
    if (gate("hover", 45)) tone({ f: vary(1250), to: 1500, type: "triangle", dur: 0.045, vol: 0.03 });
  },
  /** bubbly pop on press */
  click() {
    tone({ f: 720, to: 140, dur: 0.09, vol: 0.15 });
    noise({ dur: 0.025, vol: 0.04, from: 3200, to: 2800, q: 2 });
  },
  prev: () => key(0),
  select: () => key(1),
  next: () => key(2),
  /** tiny high tick for scrubbing / bursts */
  tick() {
    if (gate("tick", 25)) tone({ f: vary(2100), dur: 0.02, vol: 0.03 });
  },
  burst() {
    for (let k = 0; k < 8; k++) tone({ f: vary(1700 + k * 90), dur: 0.02, vol: 0.03, delay: k * 0.045 });
  },
  coin() {
    tone({ f: 987.77, type: "square", dur: 0.08, vol: 0.045, lp: 4000 });
    tone({ f: 1318.5, type: "square", dur: 0.35, vol: 0.045, delay: 0.08, lp: 4000 });
  },
  drop() {
    tone({ f: 260, to: 90, dur: 0.14, vol: 0.17 });
    noise({ dur: 0.04, vol: 0.05, from: 1800, to: 900 });
  },
  success() {
    [1046.5, 1318.5, 1568].forEach((f, k) => tone({ f, type: "triangle", dur: 0.24, vol: 0.05, delay: k * 0.07 }));
  },
  shimmer() {
    if (gate("shimmer", 300)) [1568, 2093, 2637].forEach((f, k) => tone({ f, type: "triangle", dur: 0.12, vol: 0.02, delay: k * 0.035 }));
  },
  whoosh() {
    if (gate("whoosh", 200)) noise({ dur: 0.3, vol: 0.1, from: 300, to: 2600, q: 0.8 });
  },
  rise() {
    if (gate("rise", 400)) tone({ f: 180, to: 720, type: "triangle", dur: 0.9, vol: 0.025 });
  },
  search() {
    [659.25, 783.99, 987.77].forEach((f, k) => tone({ f, type: "square", dur: 0.06, vol: 0.03, delay: k * 0.06, lp: 3000 }));
  },
  /** camera dives into the CRT: low thoom + static */
  crt() {
    tone({ f: 90, to: 42, dur: 0.5, vol: 0.2 });
    noise({ dur: 0.4, vol: 0.06, from: 6000, to: 700, q: 0.5 });
  },
};

export type SfxName = keyof typeof sfx;
