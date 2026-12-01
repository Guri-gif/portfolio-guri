// Live CRT screen for the 3D console: each project plays as a tiny arcade game, drawn to a 2D canvas
// every frame and uploaded as the screen texture. Pure canvas code, no three.js. Every scene is a pure
// function of time, so there is no game state to keep in sync.
import { projects } from "./data";
import { HEART, type Art } from "./pixel";

export const SW = 1024;
export const SH = 690;
const ORANGE = "#fb5500";
const YELLOW = "#f2c230";
const GREEN = "#4ade80";
const DIM = "rgba(255,255,255,0.35)";
const TOP = 170; // play area, between the HUD and the caption
const BOTTOM = 575;

type Fonts = { pixel: string; mono: string };
type Scene = (c: CanvasRenderingContext2D, t: number, f: Fonts) => void;

const ease = (x: number) => x * x * (3 - 2 * x);
const pad = (n: number, len: number) => String(n).padStart(len, "0");

/** Pixel art at `s` px per pixel ("." = empty). */
function sprite(c: CanvasRenderingContext2D, art: Art, x: number, y: number, s: number) {
  art.rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      if (r[i] === ".") continue;
      c.fillStyle = art.palette[r[i]];
      c.fillRect(Math.round(x + i * s), Math.round(y + j * s), s, s);
    }
  });
}

/** Text with an optional hard drop shadow (arcade title style). */
function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", shadow?: string) {
  c.font = font;
  c.textAlign = align;
  if (shadow) {
    c.fillStyle = shadow;
    c.fillText(s, x + 4, y + 4);
  }
  c.fillStyle = color;
  c.fillText(s, x, y);
  c.textAlign = "left";
}

/** "+100"-style score popup; `life` 0..1 rises and fades. */
function pop(c: CanvasRenderingContext2D, s: string, x: number, y: number, life: number, f: Fonts) {
  if (life <= 0 || life >= 1) return;
  c.globalAlpha = 1 - life;
  text(c, s, x, y - life * 44, `22px ${f.pixel}`, YELLOW, "center", "#000");
  c.globalAlpha = 1;
}

/** Three-layer parallax pixel starfield scrolling left. */
function stars(c: CanvasRenderingContext2D, t: number, speed: number) {
  for (let i = 0; i < 60; i++) {
    const layer = i % 3;
    const x = SW - ((i * 137 + t * (layer + 1) * 40 * speed) % (SW + 10));
    c.fillStyle = ["rgba(140,130,255,0.35)", "rgba(255,255,255,0.4)", "rgba(255,255,255,0.85)"][layer];
    c.fillRect(Math.round(x), TOP + ((i * 71) % (BOTTOM - TOP)), layer === 2 ? 4 : 3, layer === 2 ? 4 : 3);
  }
}

/** Spinning pixel coin: the face squashes as it turns. */
function coin(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const w = Math.max(4, Math.round(Math.abs(Math.cos(t * 6)) * 24));
  c.fillStyle = "#c98f00";
  c.fillRect(x - w / 2, y - 12, w, 24);
  c.fillStyle = YELLOW;
  c.fillRect(x - w / 2 + 3, y - 9, Math.max(2, w - 6), 18);
}

const PLANE: Art = {
  palette: { W: "#ffffff", O: ORANGE, B: "#4d8fe0" },
  rows: ["O...............", "OO..............", "OOO.............", "WWWWWWWWWWWWBB..", "WWWWWWWWWWWWWWWW", ".WWWWWWWWWWWWWW.", ".....OOOO.......", "......OO........"],
};
const ENVELOPE: Art = {
  palette: { W: "#ffffff", O: ORANGE },
  rows: ["WWWWWWWWWW", "WOWWWWWWOW", "WWOWWWWOWW", "WWWOWWOWWW", "WWWWOOWWWW", "WWWWWWWWWW", "WWWWWWWWWW"],
};
const TICKET: Art = {
  palette: { O: ORANGE, W: "#ffffff" },
  rows: ["OOOOOOOOOOOO", "OWWWWOWWWWWO", ".WWWWOWWWWW.", "OWWWWOWWWWWO", "OOOOOOOOOOOO"],
};

/** FLIGHTS: side-scrolling run from DEL to DXB over a pixel city, grabbing coins, with a route meter. */
const flights: Scene = (c, t, f) => {
  stars(c, t, 1.4);
  for (let i = 0; i < 4; i++) {
    const x = SW - ((i * 300 + t * (60 + i * 15)) % (SW + 200));
    const y = 250 + ((i * 83) % 200);
    c.fillStyle = "rgba(255,255,255,0.08)";
    c.fillRect(x, y, 108, 24);
    c.fillRect(x + 24, y - 18, 54, 18);
    c.fillRect(x + 12, y + 24, 72, 12);
  }
  // scrolling skyline with blinking windows
  const BW = 48;
  for (let i = 0; i < 26; i++) {
    const h = 30 + ((i * 37) % 70);
    const x = Math.round((((i * BW - t * 90) % (26 * BW)) + 26 * BW) % (26 * BW)) - BW;
    c.fillStyle = "#1f1b3d";
    c.fillRect(x, BOTTOM - h, BW - 6, h);
    c.fillStyle = (i + Math.floor(t * 2)) % 4 ? "rgba(242,194,48,0.55)" : "rgba(251,85,0,0.75)";
    for (let wy = BOTTOM - h + 10; wy < BOTTOM - 10; wy += 18) c.fillRect(x + 12, wy, 6, 6);
  }

  const CYCLE = 8;
  const u = (t % CYCLE) / CYCLE;
  // route meter
  text(c, "DEL", 56, TOP + 34, `24px ${f.pixel}`, "#fff");
  text(c, "DXB", SW - 56, TOP + 34, `24px ${f.pixel}`, "#fff", "right");
  const m0 = 150;
  const seg = (SW - 300) / 24;
  for (let k = 0; k < 24; k++) {
    c.fillStyle = k / 24 < u ? ORANGE : "rgba(255,255,255,0.15)";
    c.fillRect(m0 + k * seg, TOP + 16, seg - 6, 14);
  }
  text(c, `${pad(Math.round(u * 2190), 4)} KM`, SW / 2, TOP + 62, `18px ${f.pixel}`, DIM, "center");

  // plane + coins along its path (a coin sits where the plane will be when it passes)
  const px = 100 + u * 700;
  const path = (time: number) => 330 + Math.sin(time * 2.2) * 40;
  const py = path(t);
  [260, 390, 520, 650, 780].forEach((cx, k) => {
    const cy = path(t - u * CYCLE + ((cx - 100) / 700) * CYCLE) + 20;
    const nose = px + 80;
    if (nose < cx) coin(c, cx, cy, t + k);
    else pop(c, "+100", cx, cy, (nose - cx) / 120, f);
  });
  const flick = Math.floor(t * 16) % 2;
  c.fillStyle = flick ? ORANGE : YELLOW;
  c.fillRect(px - 12 - flick * 8, py + 18, 12 + flick * 8, 10);
  sprite(c, PLANE, px, py, 5);
  if (u > 0.9 && Math.floor(t * 6) % 2) text(c, "LANDED! +500", SW / 2, TOP + 130, `40px ${f.pixel}`, GREEN, "center", "#000");
};

/** CRM: lead catcher. Leads fall, the CRM tray never misses (it is where each lead will land). */
const crm: Scene = (c, t, f) => {
  stars(c, t, 0.4);
  const FALL = 2.4;
  const N = 4;
  const tray = (time: number) => SW / 2 + Math.sin(time * 0.9) * 330 + Math.sin(time * 2.3) * 40;
  const y0 = TOP + 70;
  const y1 = BOTTOM - 60;
  for (let k = 0; k < N; k++) {
    const ph = (t / FALL + k / N) % 1;
    if (ph < 0.25) pop(c, "+1 BOOKED", tray(t - ph * FALL), y1, ph / 0.25, f); // last catch
    if (ph > 0.96) continue;
    const x = tray(t + (1 - ph) * FALL); // its landing spot
    sprite(c, ENVELOPE, x - 25, y0 + ph * (y1 - y0 - 35), 5);
  }
  const tx = tray(t);
  c.fillStyle = ORANGE;
  c.fillRect(tx - 80, y1 + 4, 160, 26);
  c.fillRect(tx - 80, y1 - 8, 12, 12);
  c.fillRect(tx + 68, y1 - 8, 12, 12);
  text(c, "CRM", tx, y1 + 25, `20px ${f.pixel}`, "#fff", "center");
  text(c, "LEADS 10K+", 56, TOP + 34, `22px ${f.pixel}`, DIM);
  text(c, `BOOKED ${pad(Math.floor((t / FALL) * N) % 10000, 4)}`, SW - 56, TOP + 34, `22px ${f.pixel}`, GREEN, "right");
};

/** ADMIN: coin stacker. Wallet balance as the score, stacks of coins, top-ups dropping in, ledger as a hi-score table. */
const wallet: Scene = (c, t, f) => {
  stars(c, t, 0.3);
  const bal = 248_000 + Math.floor((t * 1373) % 50_000);
  text(c, "WALLET", 60, TOP + 34, `22px ${f.pixel}`, DIM);
  text(c, `INR ${bal.toLocaleString("en-IN")}`, 60, TOP + 92, `48px ${f.pixel}`, "#fff", "left", "#6b2400");
  const base = BOTTOM - 8;
  const height = (i: number) => 2 + Math.floor(7 * Math.abs(Math.sin(t * 0.7 + i * 0.6)));
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < height(i); j++) {
      const x = 60 + i * 56;
      const y = base - (j + 1) * 16;
      c.fillStyle = "#c98f00";
      c.fillRect(x, y, 44, 14);
      c.fillStyle = i === 8 ? ORANGE : YELLOW;
      c.fillRect(x, y, 44, 9);
      c.fillStyle = "rgba(255,255,255,0.5)";
      c.fillRect(x + 6, y + 2, 10, 3);
    }
  }
  // a top-up coin drops onto a stack
  const ph = (t / 1.2) % 1;
  const col = Math.floor(t / 1.2) % 9;
  const landY = base - (height(col) + 1) * 16;
  if (ph < 0.8) coin(c, 60 + col * 56 + 22, TOP + 130 + (landY - TOP - 130) * ease(ph / 0.8), t);
  else pop(c, "TOP-UP!", 60 + col * 56 + 22, landY, (ph - 0.8) / 0.2, f);

  text(c, "HIGH SCORES", 620, TOP + 150, `20px ${f.pixel}`, ORANGE);
  const rows = [
    ["1ST", "SUB-AGENCY A", "+12,400"],
    ["2ND", "SUB-AGENCY B", "+18,000"],
    ["3RD", "TOP-UP", "+5,000"],
    ["4TH", "BOOKING 2041", "-8,150"],
    ["5TH", "BOOKING 2042", "-3,920"],
  ];
  const lit = Math.floor(t * 1.5) % rows.length;
  rows.forEach(([rank, name, amt], i) => {
    const y = TOP + 192 + i * 38;
    text(c, i === lit ? "▶" : rank, 620, y, `18px ${f.pixel}`, i === lit ? YELLOW : DIM);
    text(c, name, 690, y, `18px ${f.mono}`, i === lit ? "#fff" : "rgba(255,255,255,0.65)");
    text(c, amt, SW - 50, y, `18px ${f.pixel}`, amt.startsWith("+") ? GREEN : "rgba(255,255,255,0.65)", "right");
  });
};

/** LEADS: ticket rides a conveyor through LEAD → PAY → TICKET → NOTIFY; each station stamps it for a combo. */
const leads: Scene = (c, t, f) => {
  stars(c, t, 0.3);
  const names = ["LEAD", "PAY", "TICKET", "NOTIFY"];
  const xs = [170, 400, 630, 860];
  const beltY = 470;
  c.fillStyle = "#2a2640";
  c.fillRect(60, beltY, SW - 120, 26);
  c.fillStyle = "rgba(255,255,255,0.18)";
  for (let x = 60 + ((t * 120) % 40); x < SW - 80; x += 40) c.fillRect(x, beltY + 8, 20, 10);
  c.fillStyle = "#4a4566";
  for (let x = 80; x < SW - 60; x += 80) c.fillRect(x, beltY + 26, 16, 16);

  const phase = (t * 0.6) % 5; // 4 stations + 1 beat of "all done"
  const seg = Math.floor(phase);
  const local = phase - seg;
  xs.forEach((x, i) => {
    const done = phase > i + 0.2;
    const stamping = phase > i && phase < i + 0.4;
    c.fillStyle = stamping ? (Math.floor(t * 14) % 2 ? YELLOW : ORANGE) : done ? ORANGE : "#1f1b3d";
    c.fillRect(x - 60, beltY - 130, 120, 90);
    c.strokeStyle = "#fff";
    c.lineWidth = 4;
    c.strokeRect(x - 60, beltY - 130, 120, 90);
    c.fillStyle = done ? GREEN : "rgba(255,255,255,0.2)";
    c.fillRect(x - 8, beltY - 146, 16, 12); // status lamp
    text(c, done ? "✓" : String(i + 1), x, beltY - 70, `34px ${f.pixel}`, "#fff", "center");
    text(c, names[i], x, beltY - 160, `20px ${f.pixel}`, done ? "#fff" : DIM, "center");
    if (stamping) pop(c, "+250", x, beltY - 195, (phase - i) / 0.4, f);
  });
  if (seg < 4) {
    const from = xs[seg];
    const to = seg < 3 ? xs[seg + 1] : SW + 100;
    const tx = local < 0.4 ? from : from + (to - from) * ease((local - 0.4) / 0.6);
    sprite(c, TICKET, tx - 36, beltY - 30, 6);
  }
  const combo = xs.filter((_, i) => phase > i + 0.2).length;
  if (combo) text(c, `COMBO x${combo}`, 56, TOP + 34, `24px ${f.pixel}`, YELLOW, "left", "#000");
  if (phase > 4 && Math.floor(t * 6) % 2) text(c, "TICKET ISSUED! +1000", SW / 2, TOP + 90, `38px ${f.pixel}`, GREEN, "center", "#000");
};

const SCENES: Scene[] = [flights, crm, wallet, leads];

/** PARTY MODE overlay: rainbow sweep, falling pixel confetti and a bouncing 1UP!. */
function party(c: CanvasRenderingContext2D, t: number, f: Fonts, k: number) {
  c.save();
  c.globalAlpha = k;
  c.globalCompositeOperation = "screen";
  const g = c.createLinearGradient(0, 0, SW, 0);
  for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsla(${(i * 60 + t * 220) % 360},100%,55%,0.35)`);
  c.fillStyle = g;
  c.fillRect(0, 0, SW, SH);
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < 46; i++) {
    const x = (i * 97 + Math.sin(t * 2 + i) * 30 + 2000) % SW;
    const y = ((i * 53 + t * (160 + (i % 5) * 40)) % (SH + 40)) - 20;
    c.fillStyle = `hsl(${(i * 37 + t * 200) % 360},100%,60%)`;
    c.fillRect(x, y, 12, 12);
  }
  const s = 1 + Math.sin(t * 10) * 0.08;
  c.translate(SW / 2, SH / 2 + Math.sin(t * 6) * 18);
  c.scale(s, s);
  c.textAlign = "center";
  c.font = `150px ${f.pixel}`;
  c.fillStyle = "#000";
  c.fillText("1UP!", 8, 58);
  c.fillStyle = `hsl(${(t * 300) % 360},100%,62%)`;
  c.fillText("1UP!", 0, 50);
  c.restore();
}

export function drawScreen(
  c: CanvasRenderingContext2D,
  index: number,
  t: number,
  f: Fonts,
  pointer: { x: number; y: number } | null, // uv on the screen, 0..1
  glitch: number, // 0..1, right after switching project
  arcade: { credits: number; coinFlash: number; party: number; idle: boolean }, // party 0..1 (fades out)
) {
  const p = projects[index];
  c.textBaseline = "alphabetic";
  c.fillStyle = "#0b0a1a";
  c.fillRect(0, 0, SW, SH);

  // HUD: score, hi-score, credits
  text(c, "1UP", 56, 56, `22px ${f.pixel}`, ORANGE);
  text(c, pad((Math.floor(t * 53) + index * 2500) % 1e6, 6), 124, 56, `22px ${f.pixel}`, "#fff");
  text(c, "HI 042069", SW / 2, 56, `22px ${f.pixel}`, DIM, "center");
  text(c, `CREDIT ${pad(arcade.credits, 2)}`, SW - 56, 56, `22px ${f.pixel}`, arcade.coinFlash > 0 && Math.floor(t * 12) % 2 ? ORANGE : DIM, "right");
  // title, stage and lives
  text(c, `${p.screen}.`, 56, 132, `60px ${f.pixel}`, "#fff", "left", "#6b2400");
  text(c, `STAGE ${index + 1}-${projects.length}`, SW - 56, 100, `20px ${f.pixel}`, DIM, "right");
  for (let k = 0; k < 3; k++) sprite(c, HEART, SW - 56 - 36 - k * 44, 112, 4);
  c.fillStyle = "rgba(255,255,255,0.15)";
  for (let x = 56; x < SW - 56; x += 24) c.fillRect(x, 154, 12, 4);

  SCENES[index](c, t, f);

  // footer: caption + blinking block cursor, or an INSERT COIN nag when idle
  if (arcade.idle) {
    if (Math.floor(t * 2) % 2) text(c, "INSERT COIN ◂", 56, 632, `30px ${f.pixel}`, ORANGE);
  } else {
    c.font = `26px ${f.mono}`;
    c.fillStyle = "rgba(255,255,255,0.75)";
    const cap = `▶ ${p.name} · ${p.metric}`;
    c.fillText(cap, 56, 630);
    if (Math.floor(t * 2) % 2) c.fillRect(56 + c.measureText(cap).width + 8, 608, 14, 26);
  }

  if (arcade.party > 0) party(c, t, f, arcade.party);

  // pointer glow
  if (pointer) {
    const px = pointer.x * SW;
    const py = (1 - pointer.y) * SH;
    const g = c.createRadialGradient(px, py, 0, px, py, 220);
    g.addColorStop(0, "rgba(251,85,0,0.22)");
    g.addColorStop(1, "rgba(251,85,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, SW, SH);
  }

  // CRT: vignette, rolling band, scanlines
  const v = c.createRadialGradient(SW / 2, SH / 2, 120, SW / 2, SH / 2, 640);
  v.addColorStop(0, "rgba(255,255,255,0.05)");
  v.addColorStop(1, "rgba(0,0,0,0.6)");
  c.fillStyle = v;
  c.fillRect(0, 0, SW, SH);
  c.fillStyle = "rgba(255,255,255,0.03)";
  c.fillRect(0, ((t * 120) % (SH + 120)) - 120, SW, 120);
  c.fillStyle = "rgba(0,0,0,0.25)";
  for (let y = 0; y < SH; y += 4) c.fillRect(0, y, SW, 1);

  // glitch: shear random horizontal slices
  if (glitch > 0) {
    const q = c.getTransform().a; // canvas may be supersampled; source rect is in real pixels
    for (let i = 0; i < 8; i++) {
      const y = Math.random() * SH;
      const h = 8 + Math.random() * 40;
      c.drawImage(c.canvas, 0, y * q, SW * q, h * q, (Math.random() - 0.5) * 120 * glitch, y, SW, h);
    }
    c.fillStyle = `rgba(251,85,0,${0.15 * glitch})`;
    c.fillRect(0, 0, SW, SH);
  }
}
