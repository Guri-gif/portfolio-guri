// Live CRT screen for the 3D console: one animated mini-scene per project, drawn to a 2D canvas
// every frame and uploaded as the screen texture. Pure canvas code, no three.js.
import { projects } from "./data";

export const SW = 1024;
export const SH = 690;
const ORANGE = "#fb5500";
const DIM = "rgba(255,255,255,0.35)";

type Fonts = { pixel: string; mono: string };
type Scene = (c: CanvasRenderingContext2D, t: number, f: Fonts) => void;

const ease = (x: number) => x * x * (3 - 2 * x);

/** Flight search: dotted map, arc between airports, plane flying it, departure board. */
const flights: Scene = (c, t, f) => {
  c.fillStyle = "rgba(255,255,255,0.12)";
  for (let x = 40; x < SW; x += 28) for (let y = 170; y < 560; y += 28) c.fillRect(x, y, 3, 3);
  const A = { x: 190, y: 480 };
  const B = { x: 830, y: 260 };
  const C = { x: 470, y: 120 };
  const at = (u: number) => ({
    x: (1 - u) ** 2 * A.x + 2 * (1 - u) * u * C.x + u * u * B.x,
    y: (1 - u) ** 2 * A.y + 2 * (1 - u) * u * C.y + u * u * B.y,
  });
  c.setLineDash([10, 12]);
  c.lineDashOffset = -t * 40;
  c.strokeStyle = DIM;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(A.x, A.y);
  c.quadraticCurveTo(C.x, C.y, B.x, B.y);
  c.stroke();
  c.setLineDash([]);
  const u = ease((t * 0.22) % 1);
  for (let k = 12; k > 0; k--) {
    const p = at(Math.max(0, u - k * 0.012));
    c.fillStyle = `rgba(251,85,0,${0.5 - k * 0.04})`;
    c.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  const p = at(u);
  const q = at(Math.min(1, u + 0.01));
  c.save();
  c.translate(p.x, p.y);
  c.rotate(Math.atan2(q.y - p.y, q.x - p.x));
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(22, 0);
  c.lineTo(-14, -14);
  c.lineTo(-6, 0);
  c.lineTo(-14, 14);
  c.closePath();
  c.fill();
  c.restore();
  for (const [pt, code] of [
    [A, "DEL"],
    [B, "DXB"],
  ] as const) {
    c.fillStyle = ORANGE;
    c.beginPath();
    c.arc(pt.x, pt.y, 9 + Math.sin(t * 4) * 2, 0, 7);
    c.fill();
    c.fillStyle = "#fff";
    c.font = `30px ${f.pixel}`;
    c.fillText(code, pt.x - 30, pt.y + 48);
  }
  c.font = `22px ${f.mono}`;
  c.fillStyle = Math.floor(t * 2) % 2 ? "#4ade80" : DIM;
  c.fillText("● ON TIME", 760, 520);
};

/** CRM pipeline: cards hop LEAD → QUOTED → BOOKED. */
const crm: Scene = (c, t, f) => {
  const cols = ["LEAD", "QUOTED", "BOOKED"];
  const x0 = 60;
  const cw = 290;
  cols.forEach((name, i) => {
    c.fillStyle = "rgba(255,255,255,0.05)";
    c.fillRect(x0 + i * (cw + 20), 170, cw, 390);
    c.fillStyle = i === 2 ? "#4ade80" : DIM;
    c.font = `22px ${f.mono}`;
    c.fillText(name, x0 + i * (cw + 20) + 16, 202);
  });
  for (let k = 0; k < 6; k++) {
    const pos = (t * 0.35 + k * 0.5) % 3;
    const col = Math.floor(pos);
    const hop = ease(Math.max(0, (pos - col - 0.8) / 0.2)); // last 20% of each stage = moving
    const x = x0 + (col + (col < 2 ? hop : 0)) * (cw + 20) + 16;
    const y = 225 + (k % 3) * 108 - Math.sin(hop * Math.PI) * 30;
    c.fillStyle = col === 2 ? "rgba(74,222,128,0.18)" : "rgba(255,255,255,0.1)";
    c.fillRect(x, y, cw - 32, 88);
    c.fillStyle = [ORANGE, "#4d8fe0", "#f2c230"][k % 3];
    c.fillRect(x, y, 6, 88);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(x + 22, y + 22, 150 - (k % 2) * 40, 12);
    c.fillStyle = "rgba(255,255,255,0.3)";
    c.fillRect(x + 22, y + 50, 90, 10);
    if (col === 2) {
      c.fillStyle = "#4ade80";
      c.font = `30px ${f.pixel}`;
      c.fillText("✓", x + cw - 80, y + 56);
    }
  }
};

/** Wallet: balance counter, live bar chart, transaction ticker. */
const wallet: Scene = (c, t, f) => {
  const bal = 248_000 + Math.floor((t * 1373) % 50_000);
  c.fillStyle = DIM;
  c.font = `22px ${f.mono}`;
  c.fillText("WALLET BALANCE", 60, 200);
  c.fillStyle = "#fff";
  c.font = `64px ${f.pixel}`;
  c.fillText(`₹${bal.toLocaleString("en-IN")}`, 60, 270);
  for (let i = 0; i < 14; i++) {
    const h = 50 + 120 * Math.abs(Math.sin(t * 1.3 + i * 0.55));
    c.fillStyle = i === 13 ? ORANGE : "rgba(255,255,255,0.25)";
    c.fillRect(60 + i * 36, 550 - h, 24, h);
  }
  const rows = ["+ 12,400  Sub-agency A", "−  8,150  Booking #2041", "+  5,000  Top-up", "−  3,920  Booking #2042", "+ 18,000  Sub-agency B"];
  c.save();
  c.beginPath();
  c.rect(600, 330, 380, 230);
  c.clip();
  const off = (t * 30) % 60;
  rows.concat(rows).forEach((r, i) => {
    const y = 360 + i * 60 - off;
    c.fillStyle = r.startsWith("+") ? "#4ade80" : "rgba(255,255,255,0.6)";
    c.font = `22px ${f.mono}`;
    c.fillText(r, 612, y);
  });
  c.restore();
};

/** Automation: pulse runs Lead → Verify → Ticket → Notify, each node checks off. */
const leads: Scene = (c, t, f) => {
  const names = ["LEAD", "PAY ✓", "TICKET", "NOTIFY"];
  const xs = [150, 390, 630, 870];
  const y = 360;
  const phase = (t * 0.6) % 5; // 4 hops + 1 beat of "all done"
  c.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = phase > i + 1 ? ORANGE : "rgba(255,255,255,0.2)";
    c.beginPath();
    c.moveTo(xs[i] + 52, y);
    c.lineTo(xs[i + 1] - 52, y);
    c.stroke();
    if (phase > i && phase < i + 1) {
      const px = xs[i] + 52 + (xs[i + 1] - xs[i] - 104) * ease(phase - i);
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(px, y, 10, 0, 7);
      c.fill();
    }
  }
  xs.forEach((x, i) => {
    const lit = phase > i;
    c.fillStyle = lit ? ORANGE : "rgba(255,255,255,0.08)";
    c.beginPath();
    c.arc(x, y, 48 + (lit && phase < i + 1 ? Math.sin(t * 12) * 3 : 0), 0, 7);
    c.fill();
    c.fillStyle = "#fff";
    c.font = `34px ${f.pixel}`;
    c.textAlign = "center";
    c.fillText(lit ? "✓" : String(i + 1), x, y + 12);
    c.font = `22px ${f.mono}`;
    c.fillStyle = lit ? "#fff" : DIM;
    c.fillText(names[i], x, y + 100);
    c.textAlign = "left";
  });
  if (phase > 4) {
    c.fillStyle = "#4ade80";
    c.font = `24px ${f.mono}`;
    c.fillText("✓ ticket issued · customer notified", 300, 230);
  }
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
  c.fillStyle = "#141414";
  c.fillRect(0, 0, SW, SH);

  // header: title, project index, credit counter
  c.fillStyle = "#fff";
  c.font = `64px ${f.pixel}`;
  c.fillText(`${p.screen}.`, 56, 112);
  c.fillStyle = ORANGE;
  c.fillRect(58, 132, 90, 8);
  c.font = `24px ${f.mono}`;
  c.fillStyle = DIM;
  c.textAlign = "right";
  c.fillText(`0${index + 1}/0${projects.length}`, SW - 56, 100);
  c.font = `22px ${f.pixel}`;
  c.fillStyle = arcade.coinFlash > 0 && Math.floor(t * 12) % 2 ? ORANGE : DIM;
  c.fillText(`CREDIT ${String(arcade.credits).padStart(2, "0")}`, SW - 56, 136);
  c.textAlign = "left";

  SCENES[index](c, t, f);

  // footer: caption + blinking block cursor, or an INSERT COIN nag when idle
  if (arcade.idle) {
    if (Math.floor(t * 2) % 2) {
      c.font = `30px ${f.pixel}`;
      c.fillStyle = ORANGE;
      c.fillText("INSERT COIN ◂", 56, 632);
    }
  } else {
    c.font = `26px ${f.mono}`;
    c.fillStyle = "rgba(255,255,255,0.75)";
    const cap = `> ${p.name} · ${p.metric}`;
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
