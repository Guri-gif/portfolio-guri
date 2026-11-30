// 8-bit arcade sound chip (Web Audio API, no audio files): NES-style 12.5% / 25% pulse channels,
// a triangle bass channel and crunchy 1-bit noise. Notes step like a sequencer (arpeggios, slides).
// Browsers only allow audio after a user gesture, so the AudioContext is created by unlock() on the
// first pointerdown/keydown. Preference is stored in localStorage ("sfx" = "on" | "off"), default on.

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let pulses: Record<"p12" | "p25", PeriodicWave> | null = null;
let on = true;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  on = localStorage.getItem("sfx") !== "off";
}

/** Pulse wave with the given duty cycle (Fourier series), the nasal sound of 8-bit consoles. */
function pulse(c: AudioContext, duty: number) {
  const n = 64;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    re[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k);
    im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (Math.PI * k);
  }
  return c.createPeriodicWave(re, im);
}

export function unlock() {
  load();
  if (!on) return;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.7;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    pulses = { p12: pulse(ctx, 0.125), p25: pulse(ctx, 0.25) };
    // 1-bit noise held over 6 samples: the gritty "shhk" of a chip noise channel
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = i % 6 ? d[i - 1] : Math.random() < 0.5 ? -1 : 1;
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

/**
 * One chip voice. `f` is a note sequence stepped every `step` s (one entry = a single note);
 * `to` slides the last note; `vib` adds vibrato (fraction of the pitch). Hard attack, flat hold,
 * quick release, like a sound chip's volume envelope.
 */
type Chip = { f: number[]; step?: number; to?: number; wave?: "p12" | "p25" | "sq" | "tri"; vol: number; dur?: number; delay?: number; vib?: number };
function chip(opts: Chip) {
  withCtx((c, o) => playChip(c, o, opts));
}
function playChip(c: AudioContext, out: GainNode, { f, step = 0.05, to, wave = "p25", vol, dur = f.length * step, delay = 0, vib }: Chip) {
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  if (wave === "tri") o.type = "triangle";
  else if (wave === "sq") o.type = "square";
  else o.setPeriodicWave(pulses![wave]);
  f.forEach((hz, i) => o.frequency.setValueAtTime(hz, t + i * step));
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.003);
  g.gain.setValueAtTime(vol, t + dur * 0.65);
  g.gain.linearRampToValueAtTime(0, t + dur);
  if (vib) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 7;
    depth.gain.value = vib * f[0];
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Noise channel: `rate` sweeps the noise pitch (low rumble ↔ bright hiss), chip style. */
type Crunch = { dur: number; vol: number; rate?: [number, number]; delay?: number };
function crunch(opts: Crunch) {
  withCtx((c, o) => playCrunch(c, o, opts));
}
function playCrunch(c: AudioContext, out: GainNode, { dur, vol, rate = [1, 1], delay = 0 }: Crunch) {
  if (!noiseBuf) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  src.playbackRate.setValueAtTime(rate[0], t);
  src.playbackRate.exponentialRampToValueAtTime(rate[1], t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(g).connect(out);
  src.start(t);
  src.stop(t + dur + 0.02);
}

// rate limits so fast pointer movement never machine-guns a sound
const last: Record<string, number> = {};
const gate = (k: string, ms: number) => {
  const now = performance.now();
  if (now - (last[k] ?? 0) < ms) return false;
  last[k] = now;
  return true;
};
/** MIDI note numbers → Hz (60 = C4, 72 = C5, 84 = C6). */
const n = (...notes: number[]) => notes.map((x) => 440 * 2 ** ((x - 69) / 12));
const pick = (xs: number[]) => xs[(Math.random() * xs.length) | 0];
const thump = (delay = 0) => chip({ f: n(43), to: n(31)[0], wave: "tri", dur: 0.07, vol: 0.18, delay }); // triangle-channel kick

export const sfx = {
  /** menu cursor blip when the pointer enters something interactive (random pentatonic note) */
  hover() {
    if (gate("hover", 45)) chip({ f: n(pick([88, 91, 93, 95, 98])), wave: "p12", dur: 0.03, vol: 0.025 });
  },
  /** menu "select": two-step blip + noise click */
  click() {
    chip({ f: n(84, 91), step: 0.035, wave: "p25", vol: 0.05 });
    crunch({ dur: 0.025, vol: 0.05, rate: [1.6, 1.6] });
  },
  /** console keys: down step, confirm arpeggio, up step, each with a mechanical thump */
  prev() {
    chip({ f: n(79, 72), step: 0.045, wave: "p25", vol: 0.05 });
    thump();
  },
  select() {
    chip({ f: n(72, 76, 79, 84), step: 0.03, wave: "p25", vol: 0.05 });
    thump();
  },
  next() {
    chip({ f: n(72, 79), step: 0.045, wave: "p25", vol: 0.05 });
    thump();
  },
  /** tiny high tick for scrubbing / chips */
  tick() {
    if (gate("tick", 25)) chip({ f: n(100), wave: "p12", dur: 0.018, vol: 0.022 });
  },
  /** combo counter: rapid rising run */
  burst() {
    chip({ f: n(84, 86, 88, 91, 93, 96, 98, 100), step: 0.035, wave: "p12", vol: 0.03 });
  },
  /** coin in the slot: short high pair, second note rings out */
  coin() {
    chip({ f: n(83, 88), step: 0.07, dur: 0.45, wave: "p25", vol: 0.05 });
  },
  drop() {
    chip({ f: n(79), to: n(55)[0], wave: "p25", dur: 0.15, vol: 0.045 });
    crunch({ dur: 0.06, vol: 0.08, rate: [0.4, 0.2] });
  },
  /** level up: major run over a triangle bass */
  success() {
    chip({ f: n(72, 76, 79, 84, 88, 91, 96), step: 0.045, dur: 0.45, wave: "p25", vol: 0.04 });
    chip({ f: n(48, 55, 60), step: 0.1, dur: 0.4, wave: "tri", vol: 0.12 });
  },
  shimmer() {
    if (gate("shimmer", 300)) chip({ f: n(96, 100, 103, 108), step: 0.03, wave: "p12", vol: 0.02 });
  },
  /** noise sweep from rumble to hiss */
  whoosh() {
    if (gate("whoosh", 200)) crunch({ dur: 0.3, vol: 0.06, rate: [0.25, 2.5] });
  },
  /** charging up: long pulse slide with vibrato */
  rise() {
    if (gate("rise", 400)) chip({ f: n(48), to: n(84)[0], wave: "p25", dur: 0.9, vol: 0.025, vib: 0.02 });
  },
  search() {
    chip({ f: n(76, 79, 83, 79, 76, 83), step: 0.05, wave: "p12", vol: 0.03 });
  },
  /** camera dives into the CRT: warp-down sweep + triangle drop + falling noise */
  crt() {
    chip({ f: n(96), to: n(36)[0], wave: "sq", dur: 0.5, vol: 0.03 });
    chip({ f: n(36), to: n(24)[0], wave: "tri", dur: 0.5, vol: 0.18 });
    crunch({ dur: 0.45, vol: 0.05, rate: [3, 0.3] });
  },
  /** switch, then a power-down: falling steps over a sinking bass */
  lightsOff() {
    switchClick();
    chip({ f: n(84, 81, 78, 75, 72, 69, 66, 63, 60, 57), step: 0.055, wave: "p25", vol: 0.04, delay: 0.05 });
    chip({ f: n(48), to: n(24)[0], wave: "tri", dur: 0.6, vol: 0.15, delay: 0.05 });
  },
  /** switch, a couple of flicker ticks, then a power-up run */
  lightsOn() {
    switchClick();
    [0.07, 0.14].forEach((d) => crunch({ dur: 0.02, vol: 0.1, rate: [2.2, 2.2], delay: d }));
    chip({ f: n(60, 64, 67, 72, 76, 79, 84, 88, 91, 96), step: 0.04, wave: "p25", vol: 0.04, delay: 0.2 });
    chip({ f: n(36, 43, 48), step: 0.12, dur: 0.45, wave: "tri", vol: 0.12, delay: 0.2 });
  },
  /** springy antenna: jump slide up, wobbly slide down */
  boing() {
    chip({ f: n(60), to: n(84)[0], wave: "p25", dur: 0.12, vol: 0.05 });
    chip({ f: n(84), to: n(67)[0], wave: "p25", dur: 0.25, vol: 0.035, delay: 0.12, vib: 0.03 });
  },
  /** ball chain + tag: item-pickup twinkle */
  jingle() {
    chip({ f: n(96, 100, 103, 100, 96, 103), step: 0.04, wave: "p12", vol: 0.025 });
  },
  /** cartridge slams home: noise thud, bass kick, confirm blip */
  chunk() {
    crunch({ dur: 0.1, vol: 0.12, rate: [0.5, 0.2] });
    chip({ f: n(36), to: n(24)[0], wave: "tri", dur: 0.12, vol: 0.22 });
    chip({ f: n(84, 96), step: 0.04, wave: "p12", vol: 0.025, delay: 0.1 });
  },
  /** PARTY MODE: lead run + held finish with vibrato, harmony and bass */
  fanfare() {
    chip({ f: n(72, 76, 79, 84), step: 0.09, wave: "p25", vol: 0.045 });
    chip({ f: n(79, 84), step: 0.12, dur: 0.6, wave: "p25", vol: 0.045, delay: 0.36, vib: 0.015 });
    chip({ f: n(64, 67, 72, 76, 72, 76), step: 0.12, dur: 0.96, wave: "p12", vol: 0.02 });
    chip({ f: n(48, 55, 48, 55, 60), step: 0.18, dur: 0.96, wave: "tri", vol: 0.14 });
  },
};

/** chunky switch: noise snap + triangle kick */
function switchClick() {
  crunch({ dur: 0.03, vol: 0.14, rate: [2, 2] });
  thump();
}

export type SfxName = keyof typeof sfx;
