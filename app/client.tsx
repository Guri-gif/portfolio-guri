"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { me, projects } from "./data";
import { Reticle } from "./pixel";
import { sfx } from "./sound";
import { ProjectMock, useCountUp } from "./widgets";

const n = projects.length;

const Scene = dynamic(() => import("./console3d"), { ssr: false });

const pad = (n: number, len: number) => String(Math.min(n, 10 ** len - 1)).padStart(len, "0");

/** Mirrors the credit count (the 3D Machine owns it and broadcasts "arcade:credit"). */
function useCredits() {
  const [credits, setCredits] = useState(0);
  useEffect(() => {
    const on = (e: Event) => setCredits((e as CustomEvent<number>).detail);
    addEventListener("arcade:credit", on);
    return () => removeEventListener("arcade:credit", on);
  }, []);
  return credits;
}

/** Arcade score popup ("+100") that floats up from a screen point and fades. */
function popText(x: number, y: number, text: string) {
  const el = document.createElement("span");
  el.textContent = text;
  el.className = "pointer-events-none fixed z-[95] -translate-x-1/2 font-pixel text-sm text-[#f2c230] [text-shadow:2px_2px_0_#000]";
  Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
  document.body.append(el);
  gsap.to(el, { y: -56, opacity: 0, duration: 1, ease: "power2.out", onComplete: () => el.remove() });
}

/**
 * INSERT COIN that works: a gold coin pops up above the slot, flips, drops in and squashes, then the
 * 3D Machine takes it ("arcade:coin": credit, +100, coin sound, party every 3rd coin).
 */
export function InsertCoin() {
  const credits = useCredits();
  const [flash, setFlash] = useState(false);
  const slot = useRef<HTMLSpanElement>(null);
  const flashT = useRef(0);
  const insert = () => {
    const r = slot.current!.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const land = () => {
      dispatchEvent(new Event("arcade:coin"));
      setFlash(true);
      clearTimeout(flashT.current);
      flashT.current = window.setTimeout(() => setFlash(false), 1200);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return land();
    const coin = document.createElement("span");
    coin.textContent = "G";
    coin.className =
      "pointer-events-none fixed z-[95] -mt-3 -ml-3 grid size-6 place-items-center rounded-full border-2 border-[#8a5a00] bg-[#f2c230] font-pixel text-[10px] text-[#8a5a00] shadow-[inset_-2px_-2px_0_#c98f00]";
    Object.assign(coin.style, { left: `${x}px`, top: `${y}px` });
    document.body.append(coin);
    gsap
      .timeline({
        onComplete: () => {
          coin.remove();
          land();
          popText(x, y - 18, "+100");
        },
      })
      .fromTo(coin, { y: -70, scale: 0 }, { scale: 1, duration: 0.25, ease: "back.out(3)" })
      .to(coin, { scaleX: 0.1, duration: 0.1, repeat: 5, yoyo: true, ease: "sine.inOut" }, 0.1) // flip, flip, flip
      .to(coin, { y: 0, duration: 0.42, ease: "power2.in" }, 0.4)
      .to(coin, { scaleY: 0, duration: 0.08 });
  };
  return (
    <button onClick={insert} data-sfx="tick" className="group/coin pointer-events-auto inline-flex items-center gap-2 font-pixel text-orange uppercase">
      <span className={flash ? "text-[#f2c230]" : "animate-pulse"}>{flash ? `Credit ${pad(credits, 2)}!` : "Insert coin"}</span>
      <span ref={slot} aria-hidden className="grid h-4 w-3 place-items-center border border-current transition-colors group-hover/coin:bg-orange/25">
        <i className="h-2.5 w-0.5 bg-current" />
      </span>
    </button>
  );
}

type Bit = { id: number; left: number; dx: number; dur: number; delay: number; size: number; color: string };
const CONFETTI = ["#fb5500", "#f2c230", "#6d5cff", "#007c7c", "#e5483b", "#4ade80", "#ffffff"];

/** Page-wide party (3rd coin or the Konami code): pixel confetti rain + a rainbow PARTY MODE! banner for 6s. */
export function PartyFx() {
  const [bits, setBits] = useState<Bit[] | null>(null);
  useEffect(() => {
    let t = 0;
    const on = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setBits(
        Array.from({ length: 70 }, (_, id) => ({
          id,
          left: Math.random() * 100,
          dx: (Math.random() - 0.5) * 30,
          dur: 2.5 + Math.random() * 2,
          delay: Math.random() * 2.5,
          size: 6 + Math.round(Math.random() * 3) * 2,
          color: CONFETTI[id % CONFETTI.length],
        })),
      );
      clearTimeout(t);
      t = window.setTimeout(() => setBits(null), 6000);
    };
    addEventListener("arcade:party", on);
    return () => {
      removeEventListener("arcade:party", on);
      clearTimeout(t);
    };
  }, []);
  if (!bits) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[85] overflow-hidden">
      {bits.map((b) => (
        <i
          key={b.id}
          className="absolute top-0 block"
          style={{ left: `${b.left}%`, width: b.size, height: b.size, background: b.color, "--dx": `${b.dx}vw`, animation: `confetti-fall ${b.dur}s linear ${b.delay}s both` } as React.CSSProperties}
        />
      ))}
      <p className="absolute top-1/3 left-1/2 -translate-x-1/2 animate-[rainbow_0.8s_linear_infinite] font-pixel text-[clamp(32px,7vw,96px)] whitespace-nowrap text-orange [text-shadow:4px_4px_0_#000]">
        PARTY MODE!
      </p>
    </div>
  );
}

/**
 * Arcade HUD across the top of the hero: score (every 3D interaction awards points via the
 * "arcade:score" event), hi-score saved in localStorage, credits from the coin slot.
 */
function ArcadeHud() {
  const [score, setScore] = useState(0);
  const credits = useCredits();
  const [hi, setHi] = useState(42069);
  const total = useRef(0);
  const shown = useCountUp(score);
  useEffect(() => {
    const saved = Number(localStorage.getItem("hi") ?? 0);
    const onScore = (e: Event) => {
      total.current += (e as CustomEvent<number>).detail;
      setScore(total.current);
      if (total.current > Math.max(saved, Number(localStorage.getItem("hi") ?? 0))) {
        localStorage.setItem("hi", String(total.current));
        setHi(total.current);
      }
    };
    const t = setTimeout(() => setHi((h) => Math.max(h, saved)), 0); // after hydration: no SSR mismatch
    addEventListener("arcade:score", onScore);
    return () => {
      clearTimeout(t);
      removeEventListener("arcade:score", onScore);
    };
  }, []);
  return (
    <div
      data-hero-fade
      className="pointer-events-none absolute top-20 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-10 font-pixel text-[11px] tracking-[0.2em] whitespace-nowrap lg:flex"
    >
      <span aria-hidden>
        <span className="text-orange">1UP</span> {pad(shown, 6)}
      </span>
      <span aria-hidden>HI-SCORE {pad(Math.max(hi, score), 6)}</span>
      <span aria-hidden>CREDIT {pad(credits, 2)}</span>
      <InsertCoin />
    </div>
  );
}

/** Hero: a real-time 3D console that cycles through projects (← → keys work too). */
export function Console() {
  const [i, setI] = useState(0);
  const prev = () => setI((v) => (v - 1 + n) % n);
  const next = () => setI((v) => (v + 1) % n);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        sfx.prev();
        setI((v) => (v - 1 + n) % n);
      }
      if (e.key === "ArrowRight") {
        sfx.next();
        setI((v) => (v + 1) % n);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pill = "grid size-8 place-items-center rounded-full bg-ink text-white transition-transform hover:scale-110 dark:bg-fg dark:text-paper";
  return (
    <>
      <div className="absolute inset-0">
        <Scene index={i} onPrev={prev} onNext={next} onSelect={() => document.getElementById("work")?.scrollIntoView()} />
      </div>
      <ArcadeHud />
      <div data-hero-fade className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white/70 p-1.5 backdrop-blur-md dark:bg-black/40">
        <button onClick={prev} data-magnetic data-sfx="prev" aria-label="Previous project" className={pill}>←</button>
        <p aria-live="polite" className="w-56 text-center font-mono text-xs">
          {projects[i].name}
        </p>
        <button onClick={next} data-magnetic data-sfx="next" aria-label="Next project" className={pill}>→</button>
      </div>
    </>
  );
}

/** Scroll-triggered animations, driven by data attributes in page.tsx. Skipped for reduced motion. */
export function ScrollFx() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ease = "power3.out";
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) =>
        gsap.from(el, { y: 60, opacity: 0, duration: 1, ease, scrollTrigger: { trigger: el, start: "top 85%" } }),
      );
      gsap.utils.toArray<HTMLElement>("[data-stagger]").forEach((el) =>
        gsap.from(el.children, { y: 80, opacity: 0, duration: 0.9, stagger: 0.12, ease, scrollTrigger: { trigger: el, start: "top 80%" } }),
      );
      // words fill in one by one as you scroll through the statement (opacity, so it works in both themes)
      gsap.utils.toArray<HTMLElement>("[data-words]").forEach((el) =>
        gsap.fromTo(el.children, { opacity: 0.22 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } }),
      );
      // "70%" counts up from 0
      const counters = gsap.utils.toArray<HTMLElement>("[data-count]");
      counters.forEach((el) => {
        const final = el.dataset.count!; // e.g. "70%"
        const end = parseInt(final);
        const suffix = final.replace(/^\d+/, "");
        const o = { v: 0 };
        gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 90%" }, onUpdate: () => void (el.textContent = Math.round(o.v) + suffix) });
      });
      gsap.to("[data-hero-fade]", { opacity: 0, y: -40, scrollTrigger: { trigger: "#top", start: "top top", end: "+=50%", scrub: true } });
      gsap.to("[data-spin]", { rotate: 360, ease: "none", scrollTrigger: { trigger: "[data-spin]", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.from("[data-rise]", { yPercent: 35, opacity: 0, ease: "none", scrollTrigger: { trigger: "[data-rise]", start: "top bottom", end: "top 45%", scrub: true } });
      return () => counters.forEach((el) => (el.textContent = el.dataset.count!)); // restore final values on revert
    });
    return () => mm.revert();
  }, []);
  return null;
}

/** Featured works: list on the left, coloured preview on the right. */
/** Real product screenshots in a browser frame: crossfades every 3.5s; chips jump to a screen. */
function Shots({ shots, url }: { shots: { src: string; label: string }[]; url: string }) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (shots.length < 2) return;
    const t = setInterval(() => setK((v) => (v + 1) % shots.length), 3500);
    return () => clearInterval(t);
  }, [shots.length]);
  return (
    <figure className="w-full max-w-xl">
      {/* CRT bezel: square white frame, hard shadow, pixel lights + a blinking LIVE tag */}
      <div data-cursor="Live app" className="overflow-hidden border-[3px] border-white bg-black/30 shadow-[6px_6px_0_rgb(0_0_0_/_0.45)] transition-transform duration-500 hover:-translate-y-1 hover:scale-[1.015]">
        <div className="flex items-center gap-1.5 border-b-[3px] border-white bg-black/60 px-3 py-2">
          <i className="size-2.5 bg-[#ff5f57]" />
          <i className="size-2.5 bg-[#febc2e]" />
          <i className="size-2.5 bg-[#28c840]" />
          <span className="ml-3 flex-1 truncate bg-white/10 px-2 py-0.5 text-center font-pixel text-[9px] text-white/70 uppercase">{url}</span>
          <span className="flex items-center gap-1 font-pixel text-[9px] text-[#ff5f57]">
            <i className="size-1.5 animate-pulse bg-current" />
            LIVE
          </span>
        </div>
        <div className="relative aspect-[800/457] bg-black/40">
          {shots.map((s, j) => (
            <Image
              key={s.src}
              src={s.src}
              alt={`${s.label} (customer data blurred)`}
              fill
              sizes="(min-width: 768px) 576px, 90vw"
              className={`object-cover object-top transition-opacity duration-700 ${j === k ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-1.5">
        {shots.map((s, j) => (
          <button
            key={s.src}
            data-sfx="tick"
            onClick={() => setK(j)}
            className={`px-2.5 py-1 font-pixel text-[9px] uppercase transition-colors ${j === k ? "bg-white text-ink" : "bg-white/15 hover:bg-white/25"}`}
          >
            {s.label}
          </button>
        ))}
      </figcaption>
    </figure>
  );
}

export function Works() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<"shots" | "demo">("shots");
  const p = projects[i];
  // auto-advance every 7s; pauses while the pointer is inside the section
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), 7000);
    return () => clearTimeout(t);
  }, [i, paused]);
  return (
    <div className="grid gap-4 md:grid-cols-2" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div data-spot className="arcade flex min-h-[420px] flex-col bg-card p-5 [--spot:rgb(251_85_0_/_0.12)] md:min-h-[680px]">
        <p className="font-pixel text-xs">
          <span className="text-orange">▶ STAGE 03</span>{" "}
          <span data-scramble className="text-neutral-500">
            SELECT GAME
          </span>
        </p>
        <ul className="relative z-[2] mt-auto space-y-2 md:mt-16">
          {projects.map((x, k) => (
            <li key={x.name}>
              <button
                aria-label={x.name}
                onMouseEnter={() => setI(k)}
                onFocus={() => setI(k)}
                onClick={() => setI(k)}
                className={`flex items-baseline gap-3 text-left text-3xl font-medium tracking-tight transition-all duration-300 md:text-5xl ${
                  k === i ? "translate-x-2 text-fg" : "text-neutral-400 hover:text-neutral-600"
                }`}
              >
                <span className={`w-7 shrink-0 text-center font-pixel text-[10px] ${k === i ? "animate-pulse text-xs text-orange" : "border border-current py-0.5 text-neutral-400"}`}>
                  {k === i ? "▶" : `0${k + 1}`}
                </span>
                <span data-scramble>{x.name}</span>
              </button>
              {k === i && (
                <span
                  key={`${i}${paused}`}
                  className="mt-2 ml-10 block h-1.5 max-w-xs origin-left bg-[repeating-linear-gradient(90deg,var(--color-orange)_0_8px,transparent_8px_11px)]"
                  style={paused ? undefined : { animation: "fill 7s linear both" }}
                />
              )}
            </li>
          ))}
        </ul>
        {/* arcade controls legend + attract-mode status */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 font-pixel text-[10px] text-neutral-400">
          <span className={paused ? "" : "animate-pulse"}>{paused ? "PLAYER 1 IN CONTROL · TRY THE DEMO →" : "DEMO MODE · HOVER TO PLAY"}</span>
          <span className="flex items-center gap-2">
            <span className="border border-current px-1">▲▼</span> HOVER
            <span className="border border-current px-1">●</span> SELECT
          </span>
        </div>
      </div>
      <div
        data-spot
        className={`group arcade flex min-h-[560px] flex-col gap-6 overflow-hidden p-6 text-white transition-colors duration-500 md:min-h-[680px] ${p.bg}`}
      >
        <Reticle />
        <div className="relative z-[2] flex flex-wrap items-center gap-2">
          <span className="font-pixel text-[10px] text-white/60">LOADOUT</span>
          {p.tags.map((t) => (
            <span key={t} className="bg-white/15 px-2.5 py-1 font-pixel text-[10px] uppercase">
              {t}
            </span>
          ))}
          {/* real product screens vs the interactive toy demo */}
          <div role="tablist" aria-label="Preview" className="ml-auto flex bg-black/25 p-0.5 font-pixel text-[10px] uppercase">
            {(["shots", "demo"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                data-sfx="tick"
                onClick={() => setView(v)}
                className={`px-3 py-1 transition-colors ${view === v ? "bg-white text-ink" : "text-white/75 hover:text-white"}`}
              >
                {v === "shots" ? "Real screens" : "Live demo"}
              </button>
            ))}
          </div>
        </div>
        <div
          key={`${i}${view}`}
          className="relative z-[2] flex flex-1 items-center justify-center transition-[opacity,translate] duration-500 starting:translate-y-6 starting:opacity-0"
        >
          {view === "shots" ? <Shots shots={p.shots} url={p.url} /> : <ProjectMock i={i} />}
        </div>
        <div key={`t${i}`} className="transition-opacity duration-500 starting:opacity-0">
          <p className="font-mono text-[11px] tracking-widest text-white/70 uppercase">{p.product}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
            <span className="font-pixel text-4xl md:text-5xl">{p.screen}.</span>
            <span className="text-xl font-medium md:text-2xl">
              <span className="mr-2 align-middle font-pixel text-[10px] text-[#f2c230]">HI-SCORE</span>
              {p.metric}
            </span>
          </div>
          <p className="mt-2 max-w-lg text-sm text-white/80">{p.blurb}</p>
          <p className="mt-3 mb-1.5 font-pixel text-[10px] text-white/60">UNLOCKED FEATURES</p>
          <ul className="flex flex-wrap gap-1.5" aria-label="Features">
            {p.features.map((f) => (
              <li key={f} className="border border-dashed border-white/35 px-2.5 py-0.5 text-[11px] text-white/85">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Copies the email address, with a fallback message if the clipboard is blocked. */
export function CopyEmail() {
  const [msg, setMsg] = useState("Copy email");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(me.email);
      setMsg("Copied!");
      sfx.success();
    } catch {
      setMsg("Couldn't copy, select it instead");
    }
    setTimeout(() => setMsg("Copy email"), 2000);
  };
  return (
    <button
      onClick={copy}
      data-sfx=""
      className="border-2 border-white px-3 py-1.5 font-pixel text-xs uppercase shadow-[3px_3px_0_#fb5500] transition-[translate,box-shadow,background-color,color] hover:bg-white hover:text-[#0a0a0a] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
    >
      <span aria-live="polite">{msg}</span>
    </button>
  );
}

const ACHIEVEMENTS = [
  ["about", "ORIGIN STORY"],
  ["work", "GAME SELECT"],
  ["skills", "SKILL TREE"],
  ["experience", "LORE MASTER"],
  ["contact", "FINAL BOSS"],
] as const;

/** Reaching each section unlocks an achievement once: a toast, a chime, and +500 on the hero's score. */
export function Achievements() {
  const [toast, setToast] = useState<{ name: string; n: number } | null>(null);
  useEffect(() => {
    let count = 0;
    let hide = 0;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          setToast({ name: ACHIEVEMENTS.find(([id]) => id === e.target.id)![1], n: ++count });
          sfx.success();
          dispatchEvent(new CustomEvent("arcade:score", { detail: 500 }));
          clearTimeout(hide);
          hide = window.setTimeout(() => setToast(null), 2800);
        }),
      { rootMargin: "0px 0px -40% 0px" }, // fires once a section's top passes 60% of the viewport
    );
    ACHIEVEMENTS.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => {
      io.disconnect();
      clearTimeout(hide);
    };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed bottom-4 left-1/2 z-[75] -translate-x-1/2">
      {toast && (
        <div
          key={toast.n}
          className="arcade flex items-center gap-3 bg-[#0a0a0a] px-4 py-3 font-pixel whitespace-nowrap text-white transition-[translate,opacity] duration-300 starting:translate-y-6 starting:opacity-0"
        >
          <span className="text-2xl text-[#f2c230]">★</span>
          <span>
            <span className="block text-[10px] text-orange">ACHIEVEMENT {toast.n}/5</span>
            <span className="text-sm">{toast.name}</span>
          </span>
          <span className="text-xs text-[#f2c230]">+500</span>
        </div>
      )}
    </div>
  );
}

/** Arcade end screen: "CONTINUE? 9…0", then GAME OVER, on loop. Pressing it plays again from the top. */
export function Continue() {
  const [t, setT] = useState(9);
  useEffect(() => {
    const id = setTimeout(() => setT((v) => (v ? v - 1 : 9)), t ? 1000 : 2500);
    return () => clearTimeout(id);
  }, [t]);
  // insert coin to continue: any new credit restarts the countdown (and revives GAME OVER)
  useEffect(() => {
    const on = () => setT(9);
    addEventListener("arcade:credit", on);
    return () => removeEventListener("arcade:credit", on);
  }, []);
  return (
    <a href="#top" aria-label="Back to top" data-sfx="coin" className="group grid place-items-center gap-4 px-4 py-14 text-center font-pixel md:py-20">
      <span aria-hidden className="text-[clamp(34px,7vw,96px)] leading-none text-orange [text-shadow:4px_4px_0_#6b2400] group-hover:animate-pulse">
        {t ? `CONTINUE? ${t}` : "GAME OVER"}
      </span>
      <span aria-hidden className="animate-pulse text-xs tracking-[0.3em] text-white/80 md:text-sm">PRESS START ▲ PLAY AGAIN</span>
    </a>
  );
}

/* ───────────── contact: a live "brief builder" ───────────── */

const NEEDS = ["Web app", "Booking portal", "CRM", "Dashboard", "Landing page"];
const WHEN = ["ASAP", "1–2 months", "Flexible"];
// "web app + CRM": lowercase words, keep acronyms
const word = (w: string) => w.split(" ").map((x) => (x === x.toUpperCase() ? x : x.toLowerCase())).join(" ");
const list = (xs: string[]) => (xs.length < 2 ? word(xs[0] ?? "project") : `${xs.slice(0, -1).map(word).join(", ")} + ${word(xs.at(-1)!)}`);

/** Retypes text like a chat bubble: backspaces to the shared prefix, then types the rest. */
function useTyped(text: string) {
  const [out, setOut] = useState(text);
  useEffect(() => {
    const id = setInterval(
      () =>
        setOut((o) => {
          if (o === text) return o;
          let i = 0;
          while (i < o.length && o[i] === text[i]) i++;
          return o.length > i ? o.slice(0, Math.max(i, o.length - 4)) : text.slice(0, i + 2);
        }),
      18,
    );
    return () => clearInterval(id);
  }, [text]);
  return out;
}

/** Mohali local time + whether I'm likely awake (updates every 30s, after mount to avoid SSR mismatch). */
function useMohaliClock() {
  const [now, setNow] = useState<{ time: string; awake: boolean } | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
    const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false });
    const tick = () => {
      const d = new Date();
      const h = Number(hourFmt.format(d));
      setNow({ time: fmt.format(d), awake: h >= 9 && h < 23 });
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

const STARS: Record<string, string> = { ASAP: "★★★", "1–2 months": "★★", Flexible: "★" }; // difficulty = how tight the timeline is

/**
 * The contact card as an arcade "new challenger" screen: CRT grid + scanlines, live Mohali HUD,
 * quest + difficulty select, and an RPG dialogue box that types the brief. "Press start" opens the
 * visitor's mail app with subject + message prefilled.
 */
export function ContactCard() {
  const [needs, setNeeds] = useState<string[]>(["Web app"]);
  const [when, setWhen] = useState("1–2 months");
  const clock = useMohaliClock();
  const message = `Hi Gursewak 👋 I'm looking for a ${list(needs)}${
    when === "ASAP" ? ", ideally ASAP" : when === "Flexible" ? ", timeline is flexible" : `, timeline ${when}`
  }. Can we talk?`;
  const typed = useTyped(message);
  const href = `mailto:${me.email}?subject=${encodeURIComponent(`Project: ${list(needs)}`)}&body=${encodeURIComponent(message)}`;
  const toggle = (n: string) => setNeeds((xs) => (xs.includes(n) ? (xs.length > 1 ? xs.filter((x) => x !== n) : xs) : [...xs, n]));
  const chip = (on: boolean) =>
    `border-2 px-3 py-1.5 font-pixel text-[10px] uppercase transition-all duration-200 active:translate-y-0.5 ${
      on
        ? "border-orange bg-orange text-white shadow-[3px_3px_0_#f2c230]"
        : "border-[#6d5cff]/60 text-white/75 hover:border-[#6d5cff] hover:text-white hover:shadow-[0_0_12px_#6d5cff]"
    }`;
  const label = "mb-2 font-pixel text-[10px] text-[#8f82ff] uppercase";

  return (
    <div data-reveal data-tilt className="glow-border p-[3px] shadow-[6px_6px_0_var(--px)]">
      {/* CRT game screen (dark in both themes): violet pixel grid + vignette + scanlines */}
      <div className="relative isolate flex h-full min-h-[460px] flex-col overflow-hidden bg-[#0d0b1e] bg-[linear-gradient(rgb(109_92_255_/_0.14)_1px,transparent_1px),linear-gradient(90deg,rgb(109_92_255_/_0.14)_1px,transparent_1px)] bg-[size:24px_24px] p-6 text-white shadow-[inset_0_0_90px_rgb(0_0_0_/_0.85)]">
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,rgb(255_255_255_/_0.04)_0_1px,transparent_1px_3px)]" />

        {/* HUD: live Mohali status */}
        <div className="flex flex-wrap items-center justify-between gap-2 font-pixel text-[10px] uppercase">
          <span className="flex items-center gap-2">
            <span className="text-orange">1UP</span>
            <span className={`relative flex size-2 ${clock && !clock.awake ? "text-sky-300" : "text-green-400"}`}>
              <span className="absolute inline-flex size-full animate-ping bg-current opacity-60" />
              <span className="relative inline-flex size-2 bg-current" />
            </span>
            {clock ? `${clock.awake ? "Online" : "Asleep · replies by morning"} · ${clock.time} Mohali` : "Mohali, India"}
          </span>
          <span className="text-[#f2c230]">Reply &lt; 24h</span>
        </div>

        {/* versus-screen flash */}
        <div className="-mx-6 mt-5 bg-[repeating-linear-gradient(-45deg,#e5483b_0_10px,#f2c230_10px_20px)] py-1">
          <p className="bg-[#0d0b1e] py-1.5 text-center font-pixel text-xs tracking-widest text-[#f2c230]">
            <span className="animate-pulse">NEW CHALLENGER APPROACHING!</span>
          </p>
        </div>

        <p className="mt-5 text-3xl leading-tight font-medium md:text-4xl">
          Got something to build? <span className="text-orange [text-shadow:3px_3px_0_#6b2400]">Let&apos;s talk.</span>
        </p>

        {/* brief builder */}
        <div className="relative z-[2] mt-6 space-y-4">
          <div>
            <p className={label}>Choose your quest</p>
            <div className="flex flex-wrap gap-1.5">
              {NEEDS.map((n) => (
                <button key={n} aria-pressed={needs.includes(n)} data-sfx="tick" onClick={() => toggle(n)} className={chip(needs.includes(n))}>
                  {needs.includes(n) && "▶ "}
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className={label}>Difficulty</p>
            <div className="flex flex-wrap gap-1.5">
              {WHEN.map((w) => (
                <button key={w} aria-pressed={when === w} data-sfx="tick" onClick={() => setWhen(w)} className={chip(when === w)}>
                  {w} <span className={when === w ? "" : "text-[#f2c230]"}>{STARS[w]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* the brief, typed live into an RPG dialogue box */}
          <div className="relative !mt-6 flex gap-3 border-4 border-double border-white bg-black/80 p-3 pt-4">
            <span className="absolute -top-2.5 left-3 bg-[#0d0b1e] px-1.5 font-pixel text-[10px] text-orange">PLAYER 2</span>
            <span className="grid size-10 shrink-0 place-items-center bg-orange font-pixel text-xs shadow-[2px_2px_0_#f2c230]">P2</span>
            <p aria-live="polite" className="min-h-[3.5rem] flex-1 pr-3 text-sm leading-snug">
              {typed}
            </p>
            <span aria-hidden className="absolute right-2 bottom-1 animate-bounce font-pixel text-[10px] text-[#f2c230]">
              ▼
            </span>
          </div>
        </div>

        <div className="relative z-[2] mt-auto grid pt-6">
          <a
            href={href}
            data-cursor="Send"
            data-sfx="coin"
            onClick={() => dispatchEvent(new CustomEvent("arcade:score", { detail: 1000 }))}
            className="group bg-orange py-3 text-center font-pixel text-sm text-white uppercase shadow-[4px_4px_0_#f2c230] transition-all hover:bg-[#f2c230] hover:text-ink hover:shadow-[4px_4px_0_#e5483b] active:translate-x-1 active:translate-y-1 active:shadow-none"
          >
            <span className="animate-pulse group-hover:animate-none">▶ Press start · send the brief</span>
          </a>
        </div>
      </div>
    </div>
  );
}
