"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { me, projects } from "./data";
import { sfx } from "./sound";
import { ProjectMock } from "./widgets";

const n = projects.length;

const Scene = dynamic(() => import("./console3d"), { ssr: false });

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

  const pill = "grid size-8 place-items-center rounded-full bg-ink text-white transition-transform hover:scale-110";
  return (
    <>
      <div className="absolute inset-0">
        <Scene index={i} onPrev={prev} onNext={next} onSelect={() => document.getElementById("work")?.scrollIntoView()} />
      </div>
      <div data-hero-fade className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white/70 p-1.5 backdrop-blur-md">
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
      // words darken one by one as you scroll through the statement
      gsap.utils.toArray<HTMLElement>("[data-words]").forEach((el) =>
        gsap.fromTo(el.children, { color: "#d4d4d4" }, { color: "#0a0a0a", stagger: 0.1, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } }),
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
export function Works() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const p = projects[i];
  // auto-advance every 7s; pauses while the pointer is inside the section
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), 7000);
    return () => clearTimeout(t);
  }, [i, paused]);
  return (
    <div className="grid gap-2 md:grid-cols-2" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div data-spot className="flex min-h-[420px] flex-col rounded-lg bg-card p-5 [--spot:rgb(251_85_0_/_0.12)] md:min-h-[680px]">
        <p data-scramble className="font-mono text-sm text-neutral-500">
          Featured Works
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
                  k === i ? "translate-x-2 text-ink" : "text-neutral-400 hover:text-neutral-600"
                }`}
              >
                <span className="font-mono text-xs text-neutral-400">0{k + 1}</span>
                <span data-scramble>{x.name}</span>
              </button>
              {k === i && (
                <span
                  key={`${i}${paused}`}
                  className="mt-1 ml-9 block h-0.5 max-w-xs origin-left bg-orange"
                  style={paused ? undefined : { animation: "fill 7s linear both" }}
                />
              )}
            </li>
          ))}
        </ul>
        <p className="mt-8 font-mono text-[11px] text-neutral-400">{paused ? "paused · play with the demo →" : "auto-playing · hover to explore"}</p>
      </div>
      <div
        data-spot
        className={`flex min-h-[560px] flex-col gap-6 overflow-hidden rounded-lg p-6 text-white transition-colors duration-500 md:min-h-[680px] ${p.bg}`}
      >
        <div className="flex flex-wrap gap-2">
          {p.tags.map((t) => (
            <span key={t} className="rounded-md bg-white/15 px-2.5 py-1 font-mono text-xs">
              {t}
            </span>
          ))}
        </div>
        <div key={i} className="relative z-[2] flex flex-1 items-center justify-center transition-[opacity,translate] duration-500 starting:translate-y-6 starting:opacity-0">
          <ProjectMock i={i} />
        </div>
        <div key={`t${i}`} className="transition-opacity duration-500 starting:opacity-0">
          <div className="flex flex-wrap items-baseline gap-x-4">
            <span className="font-pixel text-4xl md:text-5xl">{p.screen}.</span>
            <span className="text-xl font-medium md:text-2xl">{p.metric}</span>
          </div>
          <p className="mt-2 max-w-md text-sm text-white/80">{p.blurb}</p>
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
    <button onClick={copy} data-magnetic data-sfx="" className="rounded-md bg-card px-3 py-1.5 text-sm transition-colors hover:bg-neutral-200">
      <span aria-live="polite">{msg}</span>
    </button>
  );
}
