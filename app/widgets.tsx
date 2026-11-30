"use client";

// Interactive mini-demos that fill the cards. Each list is indexed in the same order as the
// matching array in data.ts (stats, values, projects).

import { useEffect, useId, useRef, useState } from "react";
import { sfx } from "./sound";

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

export function useCountUp(target: number) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      cur.current = from + (target - from) * (1 - (1 - k) ** 3);
      setV(Math.round(cur.current));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

const inr = (n: number) => `₹${Math.abs(n).toLocaleString("en-IN")}`;

/* ───────────────────────── stats ───────────────────────── */

/** 70% efficiency: ring fills on scroll, replays on hover. */
function Gauge() {
  const [ref, seen] = useInView<SVGSVGElement>();
  const [run, setRun] = useState(0);
  return (
    <svg ref={ref} viewBox="0 0 140 140" className="size-36 md:size-40" onPointerEnter={() => {
      sfx.rise();
      setRun((r) => r + 1);
    }}>
      <circle cx="70" cy="70" r="64" fill="none" strokeDasharray="1 5" className="stroke-neutral-300 origin-center animate-[spin_24s_linear_infinite] [transform-box:fill-box]" />
      <circle cx="70" cy="70" r="52" fill="none" strokeWidth="12" className="stroke-card" />
      {seen && (
        <circle
          key={run}
          cx="70"
          cy="70"
          r="52"
          fill="none"
          stroke="#fb5500"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="326.7"
          transform="rotate(-90 70 70)"
          className="transition-[stroke-dashoffset] duration-[1600ms] ease-out starting:[stroke-dashoffset:326.7]"
          style={{ strokeDashoffset: 326.7 * 0.3 }}
        />
      )}
      <text x="70" y="64" textAnchor="middle" className="fill-neutral-400 font-mono text-[10px] line-through">EXCEL</text>
      <text x="70" y="82" textAnchor="middle" className="fill-orange font-mono text-[12px] font-semibold">CRM</text>
    </svg>
  );
}

/** 40% faster: before/after load bars race; hover to race again. */
function Race() {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [run, setRun] = useState(0);
  const rows = [
    { label: "Before", s: 2.5, cls: "bg-neutral-300" },
    { label: "After · Node + Next.js", s: 1.5, cls: "bg-orange" },
  ];
  return (
    <div ref={ref} onPointerEnter={() => {
      sfx.rise();
      setRun((r) => r + 1);
    }} className="w-full max-w-xs space-y-4">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1.5 flex justify-between font-mono text-[11px] text-neutral-500">
            <span>{r.label}</span>
            <span>{r.s.toFixed(1)}s</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-card">
            {seen && <div key={run} className={`h-full origin-left rounded-full ${r.cls}`} style={{ animation: `fill ${r.s}s cubic-bezier(.3,.7,.2,1) both` }} />}
          </div>
        </div>
      ))}
      <p className="font-mono text-[10px] text-neutral-400">hover to race again</p>
    </div>
  );
}

/** +35% engagement: sparkline draws itself; hover to read any week. */
const WEEKS = [8, 11, 10, 15, 14, 19, 18, 24, 23, 29, 32, 35];
function Spark() {
  const [ref, seen] = useInView<SVGSVGElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId();
  const W = 260;
  const H = 90;
  const xy = WEEKS.map((v, i) => [(i / (WEEKS.length - 1)) * W, H - (v / 40) * H] as const);
  const d = "M" + xy.map((p) => p.join(",")).join(" L");
  const h = hover === null ? null : xy[hover];
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H + 22}`}
      className="w-full max-w-xs overflow-visible"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const k = Math.max(0, Math.min(WEEKS.length - 1, Math.round(((e.clientX - r.left) / r.width) * (WEEKS.length - 1))));
        if (k !== hover) sfx.tick(); // a detent click per data point
        setHover(k);
      }}
      onPointerLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fb5500" stopOpacity=".25" />
          <stop offset="1" stopColor="#fb5500" stopOpacity="0" />
        </linearGradient>
      </defs>
      {seen && (
        <>
          <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#${gid})`} className="transition-opacity delay-700 duration-1000 starting:opacity-0" />
          <path
            d={d}
            fill="none"
            stroke="#fb5500"
            strokeWidth="2.5"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1"
            className="transition-[stroke-dashoffset] duration-[1800ms] ease-out starting:[stroke-dashoffset:1]"
            style={{ strokeDashoffset: 0 }}
          />
        </>
      )}
      {h && hover !== null && (
        <g>
          <line x1={h[0]} x2={h[0]} y1={0} y2={H} strokeDasharray="2 3" className="stroke-fg" />
          <circle cx={h[0]} cy={h[1]} r="5" className="fill-fg" />
          <text x={Math.min(Math.max(h[0], 30), W - 30)} y={H + 18} textAnchor="middle" className="fill-fg font-mono text-[11px]">
            wk {hover + 1} · +{WEEKS[hover]}%
          </text>
        </g>
      )}
      {hover === null && (
        <text x={W} y={H + 18} textAnchor="end" className="fill-neutral-400 font-mono text-[10px]">
          hover the line →
        </text>
      )}
    </svg>
  );
}

export function StatViz({ i }: { i: number }) {
  return [<Gauge key="g" />, <Race key="r" />, <Spark key="s" />][i] ?? null;
}

/* ───────────────────────── values ───────────────────────── */

const MESSY = ["function getData(u) {", "  var a = fetch(u)", "  var b = fetch(u) // again?", "  return a || b", "}"];
const CLEAN = ["export const useTrips = () =>", "  useQuery({", "    queryKey: ['trips'],", "    queryFn: api.trips,", "  })"];

/** Messy code refactors itself; hover pins the clean version. */
function CodeMorph() {
  const [flip, setFlip] = useState(false);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    if (hover) return;
    const t = setInterval(() => setFlip((f) => !f), 2600);
    return () => clearInterval(t);
  }, [hover]);
  const clean = hover || flip;
  return (
    <div
      onPointerEnter={() => {
        sfx.shimmer();
        setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      className="w-full rounded-lg bg-black/25 p-3 font-mono text-[11px] leading-relaxed text-white shadow-xl backdrop-blur"
    >
      <div className="mb-2 flex items-center gap-1.5">
        {["bg-white/50", "bg-white/35", "bg-white/20"].map((c) => (
          <span key={c} className={`size-2 rounded-full ${c}`} />
        ))}
        <span className="ml-2 opacity-60">trips.ts</span>
        <span className={`ml-auto rounded px-1.5 py-0.5 text-[10px] ${clean ? "bg-white text-orange" : "bg-yellow-300 text-ink"}`}>
          {clean ? "✓ 1 call, cached" : "⚠ 2 duplicate calls"}
        </span>
      </div>
      <div key={String(clean)}>
        {(clean ? CLEAN : MESSY).map((l, k) => (
          <div
            key={k}
            style={{ transitionDelay: `${k * 60}ms` }}
            className="whitespace-pre transition-[opacity,translate,filter] duration-500 starting:translate-x-3 starting:opacity-0 starting:blur-sm"
          >
            <span className="mr-3 opacity-30">{k + 1}</span>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

type Req = { id: number; hit: boolean };
function spawn(next: React.RefObject<number>, set: React.Dispatch<React.SetStateAction<Req[]>>, n: number) {
  const add = Array.from({ length: n }, () => {
    const id = next.current++;
    return { id, hit: id % 4 !== 0 }; // 3 of 4 requests are duplicates the cache absorbs
  });
  set((d) => [...d, ...add].slice(-30));
}

/** Requests stream from the UI; duplicates stop at the cache, only misses reach the API. Click for a burst. */
function ApiDedupe() {
  const [reqs, setReqs] = useState<Req[]>([]);
  const [saved, setSaved] = useState(0);
  const next = useRef(0);
  useEffect(() => {
    const t = setInterval(() => spawn(next, setReqs, 1), 650);
    return () => clearInterval(t);
  }, []);
  const chip = "absolute top-1/2 -translate-y-1/2 rounded-md px-2 py-1 font-mono text-[10px] shadow-sm";
  return (
    <button onClick={() => spawn(next, setReqs, 8)} data-sfx="burst" data-cursor="Burst" className="relative block h-32 w-full text-fg" aria-label="Send a burst of requests">
      <span className="absolute inset-x-[8%] top-1/2 h-px bg-fg/15" />
      {reqs.map((r) => (
        <span
          key={r.id}
          onAnimationEnd={() => {
            setReqs((x) => x.filter((y) => y.id !== r.id));
            if (r.hit) setSaved((s) => s + 1);
          }}
          className={`absolute top-1/2 -mt-1 size-2 rounded-full ${r.hit ? "bg-orange" : "bg-fg"}`}
          style={{ animation: `${r.hit ? "hit" : "miss"} 1.1s ease-in forwards` }}
        />
      ))}
      <span className={`${chip} left-0 bg-white text-ink`}>UI</span>
      <span className={`${chip} left-1/2 -translate-x-1/2 bg-orange text-white`}>CACHE</span>
      <span className={`${chip} right-0 bg-white text-ink`}>API</span>
      <span className="absolute bottom-0 left-0 font-mono text-[10px]">
        calls saved: <b className="tabular-nums">{saved}</b>
      </span>
      <span className="absolute right-0 bottom-0 font-mono text-[10px] opacity-60">click = burst</span>
    </button>
  );
}

/** A layout that reflows (container queries) as the pointer resizes it; auto-breathes when idle. */
function Resizer() {
  const [w, setW] = useState<number | null>(null);
  const bp = useRef(-1); // last breakpoint (0 mobile, 1 tablet, 2 desktop), ticks when it changes
  return (
    <div
      className="w-full py-2"
      data-cursor="Resize"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const next = Math.max(0.32, Math.min(1, (e.clientX - r.left) / r.width));
        const px = r.width * next - 18; // container content width (minus padding + border)
        const b = px < 190 ? 0 : px < 270 ? 1 : 2; // same thresholds as the @min-[…] classes below
        if (b !== bp.current) {
          if (bp.current !== -1) sfx.tick();
          bp.current = b;
        }
        setW(next);
      }}
      onPointerLeave={() => setW(null)}
    >
      <div
        className={`@container mx-auto rounded-lg border border-white/30 bg-white/10 p-2 ${w === null ? "animate-[resize_6s_ease-in-out_infinite]" : "transition-[width] duration-150"}`}
        style={w === null ? undefined : { width: `${w * 100}%` }}
      >
        <div className="mb-2 flex items-center justify-between font-mono text-[10px]">
          <span className="@min-[190px]:hidden">MOBILE</span>
          <span className="hidden @min-[190px]:inline @min-[270px]:hidden">TABLET</span>
          <span className="hidden @min-[270px]:inline">DESKTOP</span>
          <span className="flex gap-1">
            <i className="size-1.5 rounded-full bg-white/60" />
            <i className="size-1.5 rounded-full bg-white/40" />
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 @min-[190px]:grid-cols-2 @min-[270px]:grid-cols-3">
          <div className="col-span-full h-8 rounded bg-white/40" />
          {Array.from({ length: 6 }, (_, k) => (
            <div key={k} className="h-7 rounded bg-white/20" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Isometric UI / API / DB stack; hover explodes the layers, a request travels through. */
function Stack() {
  const layers = [
    { t: "UI", s: "Next.js · React", c: "bg-orange text-white" },
    { t: "API", s: "Node · Express", c: "bg-[#4d8fe0] text-white" },
    { t: "DB", s: "MongoDB · MySQL", c: "bg-[#f2c230] text-ink" },
  ];
  return (
    <div className="group relative h-48 w-full [perspective:900px]" data-cursor="Explode" onPointerEnter={sfx.whoosh}>
      <div className="absolute inset-0 [--gap:26px] [transform-style:preserve-3d] group-hover:[--gap:58px]">
        {layers.map((l, i) => (
          <div
            key={l.t}
            className={`absolute top-1/2 left-1/2 -mt-11 -ml-24 grid h-22 w-48 place-items-center rounded-xl shadow-[0_20px_40px_rgb(0_0_0/0.45)] transition-transform duration-700 ease-out ${l.c}`}
            style={{ transform: `rotateX(58deg) rotateZ(-38deg) translateZ(calc(${1 - i} * var(--gap)))` }}
          >
            <div className="text-center">
              <div className="font-pixel text-xl">{l.t}</div>
              <div className="font-mono text-[10px] opacity-80">{l.s}</div>
            </div>
          </div>
        ))}
      </div>
      <span className="absolute left-1/2 -ml-1 size-2 animate-[packet_2.4s_ease-in-out_infinite] rounded-full bg-white shadow-[0_0_14px_4px_rgb(255_255_255/0.7)]" />
    </div>
  );
}

export function ValueWidget({ i }: { i: number }) {
  return [<CodeMorph key="c" />, <ApiDedupe key="a" />, <Resizer key="r" />, <Stack key="s" />][i] ?? null;
}

/* ───────────────────────── project mocks ───────────────────────── */

const FLIGHTS = [
  ["06:10", "08:45", 18240],
  ["11:30", "14:05", 21900],
  ["19:55", "22:30", 16780],
] as const;

function FlightMock() {
  const [swap, setSwap] = useState(false);
  const [run, setRun] = useState(0);
  const [from, to] = swap ? ["DXB", "DEL"] : ["DEL", "DXB"];
  const field = "flex-1 rounded-md bg-white/15 px-3 py-1.5";
  return (
    <div className="w-full max-w-md space-y-3">
      <svg viewBox="0 0 400 80" className="w-full overflow-visible">
        <path d="M20,70 Q200,-25 380,70" fill="none" stroke="white" strokeOpacity=".5" strokeDasharray="4 6" />
        <circle cx="20" cy="70" r="5" fill="white" />
        <circle cx="380" cy="70" r="5" fill="white" />
        <path d="M10,0 L-7,-7 L-3,0 L-7,7 Z" fill="white">
          <animateMotion dur="3.4s" repeatCount="indefinite" rotate="auto" path={swap ? "M380,70 Q200,-25 20,70" : "M20,70 Q200,-25 380,70"} />
        </path>
      </svg>
      <div className="flex items-center gap-2 rounded-lg bg-black/15 p-2 backdrop-blur">
        <div className={field}>
          <div className="text-[10px] uppercase opacity-60">From</div>
          <div key={from} className="font-pixel text-lg transition-all duration-300 starting:-translate-y-2 starting:opacity-0">{from}</div>
        </div>
        <button
          onClick={() => setSwap((s) => !s)}
          data-sfx="whoosh"
          aria-label="Swap airports"
          className={`grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-500 ${swap ? "rotate-180" : ""}`}
        >
          ⇄
        </button>
        <div className={field}>
          <div className="text-[10px] uppercase opacity-60">To</div>
          <div key={to} className="font-pixel text-lg transition-all duration-300 starting:translate-y-2 starting:opacity-0">{to}</div>
        </div>
        <button onClick={() => setRun((r) => r + 1)} data-sfx="search" className="self-stretch rounded-md bg-white px-3 text-sm font-medium text-ink">
          Search
        </button>
      </div>
      <ul key={`${run}${swap}`} className="space-y-1.5">
        {FLIGHTS.map(([dep, arr, fare], k) => (
          <li
            key={dep}
            style={{ transitionDelay: `${k * 90}ms` }}
            className="flex items-center justify-between rounded-md bg-white/10 px-3 py-2 font-mono text-xs transition-all duration-500 hover:bg-white/20 starting:translate-y-3 starting:opacity-0"
          >
            <span>
              {dep} → {arr}
            </span>
            <span className="opacity-60">
              {from}–{to}
            </span>
            <span className="font-semibold">{inr(fare)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const COLS = ["Lead", "Quoted", "Booked"];
const SEED = [
  { id: 1, t: "Goa · family of 4", col: 0 },
  { id: 2, t: "Dubai · honeymoon", col: 0 },
  { id: 3, t: "Bali · group of 12", col: 1 },
  { id: 4, t: "Kashmir · 6 nights", col: 1 },
  { id: 5, t: "Singapore · corporate", col: 2 },
];

/** Drag cards between columns (or tap to advance); auto-plays until you touch it. */
function Kanban() {
  const [cards, setCards] = useState(SEED);
  const [touched, setTouched] = useState(false);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    if (touched) return;
    const t = setInterval(
      () =>
        setCards((cs) => {
          const m = cs.find((c) => c.col < 2);
          return m ? cs.map((c) => (c.id === m.id ? { ...c, col: c.col + 1 } : c)) : SEED;
        }),
      1600,
    );
    return () => clearInterval(t);
  }, [touched]);
  const move = (id: number, col: number) => {
    setTouched(true);
    sfx.drop();
    if (col === 2) sfx.coin(); // booked!
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, col } : c)));
  };
  return (
    <div className="w-full max-w-md">
      <div className="grid grid-cols-3 gap-2">
        {COLS.map((name, col) => (
          <div
            key={name}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drag.current !== null && move(drag.current, col)}
            className="min-h-48 rounded-lg bg-black/15 p-2 transition-colors"
          >
            <div className="mb-2 flex justify-between font-mono text-[10px] uppercase">
              <span>{name}</span>
              <span className="rounded bg-white/20 px-1.5">{cards.filter((c) => c.col === col).length}</span>
            </div>
            {cards
              .filter((c) => c.col === col)
              .map((c) => (
                <div
                  key={c.id}
                  draggable
                  data-sfx=""
                  onDragStart={() => (drag.current = c.id)}
                  onClick={() => move(c.id, (c.col + 1) % 3)}
                  className="mb-1.5 cursor-grab rounded-md bg-white p-2 text-[11px] leading-tight font-medium text-ink shadow transition-all duration-300 hover:-rotate-2 active:cursor-grabbing starting:scale-75 starting:opacity-0"
                >
                  {c.t}
                  {col === 2 && <span className="ml-1 text-green-600">✓</span>}
                </div>
              ))}
          </div>
        ))}
      </div>
      <p className="mt-2 font-mono text-[10px] opacity-70">{touched ? "nice. that's the CRM." : "drag a card (or tap it) →"}</p>
    </div>
  );
}

const AGENCIES = [
  { n: "A", v: 72 },
  { n: "B", v: 48 },
  { n: "C", v: 90 },
  { n: "D", v: 35 },
  { n: "E", v: 64 },
];

function WalletMock() {
  const [bal, setBal] = useState(248000);
  const [tx, setTx] = useState([
    { id: 1, a: -8150, l: "Booking #2041" },
    { id: 2, a: 12400, l: "Sub-agency A" },
    { id: 3, a: -3920, l: "Booking #2042" },
  ]);
  const shown = useCountUp(bal);
  const topUp = () => {
    setBal((b) => b + 5000);
    setTx((t) => [{ id: Date.now(), a: 5000, l: "Top-up" }, ...t].slice(0, 4));
  };
  return (
    <div className="grid w-full max-w-md gap-3 sm:grid-cols-[1.2fr_1fr]">
      <div className="rounded-xl bg-white p-4 text-ink shadow-xl">
        <div className="font-mono text-[10px] text-neutral-500 uppercase">Wallet balance</div>
        <div className="mt-1 text-3xl font-semibold tabular-nums">{inr(shown)}</div>
        <button onClick={topUp} data-magnetic data-sfx="coin" className="mt-3 rounded-md bg-olive px-3 py-1.5 text-xs font-medium text-white">
          + Top up ₹5,000
        </button>
        <ul className="mt-3 space-y-1">
          {tx.map((t) => (
            <li key={t.id} className="flex justify-between font-mono text-[11px] transition-all duration-500 starting:-translate-y-2 starting:opacity-0">
              <span className="text-neutral-500">{t.l}</span>
              <span className={t.a > 0 ? "text-green-600" : ""}>
                {t.a > 0 ? "+" : "−"}
                {inr(t.a)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-black/15 p-3">
        <div className="font-mono text-[10px] uppercase opacity-70">Sub-agencies</div>
        <div className="mt-2 flex h-32 items-end gap-2">
          {AGENCIES.map((a) => (
            <div key={a.n} className="group relative flex flex-1 flex-col items-center justify-end">
              <span className="absolute -top-5 scale-0 rounded bg-white px-1 font-mono text-[10px] text-ink transition-transform group-hover:scale-100">{a.v}k</span>
              <div className="w-full origin-bottom animate-[grow_.8s_ease-out_both] rounded-t bg-white/70 transition-colors group-hover:bg-white" style={{ height: `${a.v}%` }} />
              <span className="mt-1 font-mono text-[10px]">{a.n}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const STEPS = ["New lead captured", "Payment verified", "Ticket issued", "Customer notified"];

/** Automation pipeline that runs itself on loop; "Run" restarts it. */
function FlowMock() {
  const [step, setStep] = useState(0); // 0..4 done, 5 = hold
  const ran = useRef(false); // chime only for runs the visitor started
  useEffect(() => {
    if (step === 4 && ran.current) {
      ran.current = false;
      sfx.success();
    }
  }, [step]);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % 6), 900);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="w-full max-w-sm rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase opacity-60">workflow · auto-ticketing</span>
        <button
          onClick={() => {
            ran.current = true;
            setStep(0);
          }}
          data-sfx="select"
          className="rounded-md bg-orange px-2.5 py-1 text-xs font-medium">
          ▶ Run
        </button>
      </div>
      <ol className="relative space-y-3">
        <span className="absolute top-3 bottom-3 left-[13px] w-px bg-white/15" />
        <span className="absolute top-3 left-[13px] w-px bg-orange transition-[height] duration-700" style={{ height: `${(Math.min(step, 3) / 3) * 85}%` }} />
        {STEPS.map((s, k) => {
          const done = step > k;
          const active = step === k;
          return (
            <li key={s} className="relative flex items-center gap-3">
              <span
                className={`z-10 grid size-7 place-items-center rounded-full text-xs transition-all duration-300 ${done ? "bg-orange text-white" : active ? "bg-white text-ink" : "bg-neutral-800 text-white/40"}`}
              >
                {done ? "✓" : active ? <span className="size-3 animate-spin rounded-full border-2 border-ink border-t-transparent" /> : k + 1}
              </span>
              <span className={`text-sm transition-opacity ${done || active ? "opacity-100" : "opacity-40"}`}>{s}</span>
              {done && <span className="ml-auto font-mono text-[10px] opacity-50 starting:opacity-0 transition-opacity">0.{k * 2 + 3}s</span>}
            </li>
          );
        })}
      </ol>
      <p className={`mt-3 font-mono text-[11px] text-green-400 transition-opacity ${step >= 4 ? "opacity-100" : "opacity-0"}`}>✓ done, zero manual steps</p>
    </div>
  );
}

export function ProjectMock({ i }: { i: number }) {
  return [<FlightMock key="f" />, <Kanban key="k" />, <WalletMock key="w" />, <FlowMock key="l" />][i] ?? null;
}
