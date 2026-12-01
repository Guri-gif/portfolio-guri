"use client";

// Site-wide interaction layer, driven by data attributes so page.tsx stays a server component:
//   data-magnetic        element leans toward the cursor
//   data-scramble        text decodes through random glyphs on hover / when scrolled into view
//   data-tilt            3D tilt toward the cursor + spotlight (sets --mx/--my)
//   data-spot            spotlight only
//   data-cursor="Label"  custom cursor shows a label over this element ("hand" = pixel grab hand)
//   data-marquee         track loops horizontally, speed follows scroll velocity
//   data-proximity       letters ([data-letter]) thicken and lift near the cursor
// Plus a pixel reticle cursor and an orange glyph trail behind it (fine pointers, motion allowed).
// Plus Lenis smooth scroll (synced to GSAP ScrollTrigger) and a scroll progress bar.

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { FIST, OPEN, Sprite } from "./pixel";
import { sfx, soundStore, unlock, type SfxName } from "./sound";

/** things that click / tick (data-sfx="name" swaps the click for that sound, "" silences it) */
const PRESSABLE = "a,button,[draggable=true],[data-sfx]";

function SoundToggle() {
  const on = useSyncExternalStore(soundStore.subscribe, soundStore.get, soundStore.server);
  return (
    <button
      onClick={soundStore.toggle}
      data-magnetic
      data-sfx=""
      aria-pressed={on}
      aria-label={on ? "Mute sound effects" : "Turn on sound effects"}
      className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-full bg-black/30 dark:bg-white/10 sm:bottom-4 px-3 py-2 font-mono text-[11px] text-white backdrop-blur-md"
    >
      <span className="flex h-3 items-end gap-0.5">
        {[0, 1, 2, 3].map((k) => (
          <i
            key={k}
            className={`w-0.5 origin-bottom rounded-full bg-white ${on ? "h-3 animate-[eq_0.9s_ease-in-out_infinite]" : "h-1"}`}
            style={{ animationDelay: `${k * -0.23}s` }}
          />
        ))}
      </span>
      {on ? "SOUND ON" : "SOUND OFF"}
    </button>
  );
}

const GLYPHS = "!<>-_\\/[]{}=+*^?#%&$01ABCDEFXYZ";

export function scramble(el: HTMLElement) {
  const final = (el.dataset.text ??= el.textContent ?? "");
  cancelAnimationFrame(Number(el.dataset.raf ?? 0));
  let frame = 0;
  const tick = () => {
    const done = frame / 2.2 - 3; // chars revealed so far
    el.textContent = [...final]
      .map((ch, i) => (ch === " " || i < done ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
      .join("");
    if (done < final.length) {
      frame++;
      el.dataset.raf = String(requestAnimationFrame(tick));
    } else el.textContent = final;
  };
  tick();
}

export function Fx() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;
    const off: (() => void)[] = [];
    const on = <K extends keyof DocumentEventMap>(type: K, fn: (e: DocumentEventMap[K]) => void) => {
      document.addEventListener(type, fn, { passive: true });
      off.push(() => document.removeEventListener(type, fn));
    };

    // smooth scroll
    if (!reduce) {
      const lenis = new Lenis({ anchors: true, lerp: 0.1 });
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      off.push(() => {
        gsap.ticker.remove(raf);
        lenis.destroy();
      });
    }

    // scroll progress bar
    const progress = gsap.to(bar.current, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
    off.push(() => progress.revert());

    // decode labels as they scroll into view
    const decoders = gsap.utils.toArray<HTMLElement>("[data-scramble]").map((el) =>
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => scramble(el) }),
    );
    off.push(() => decoders.forEach((s) => s.kill()));

    // marquee: constant loop, speed + direction follow scroll velocity
    gsap.utils.toArray<HTMLElement>("[data-marquee]").forEach((track) => {
      const loop = gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
      const st = ScrollTrigger.create({
        onUpdate: (s) => {
          const v = s.getVelocity() / 150;
          gsap.to(loop, { timeScale: gsap.utils.clamp(-8, 8, v || 1), duration: 0.2, overwrite: true });
          gsap.to(loop, { timeScale: s.direction, duration: 1.2, delay: 0.2 }); // settle back to cruise
        },
      });
      off.push(() => {
        st.kill();
        loop.revert();
      });
    });

    if (fine) {
      document.documentElement.classList.add("has-cursor");
      off.push(() => document.documentElement.classList.remove("has-cursor"));
      const dx = gsap.quickTo([dot.current, hand.current], "x", { duration: 0.08 });
      const dy = gsap.quickTo([dot.current, hand.current], "y", { duration: 0.08 });
      const rx = gsap.quickTo([ring.current, label.current], "x", { duration: 0.45, ease: "power3" });
      const ry = gsap.quickTo([ring.current, label.current], "y", { duration: 0.45, ease: "power3" });
      let magnet: HTMLElement | null = null;
      let tilted: HTMLElement | null = null;
      let mode = "";

      const setMode = (next: string, text = "") => {
        if (next === mode) return;
        mode = next;
        label.current!.textContent = text;
        const grab = next === "hand";
        // reticle "locks on" to interactive things: brackets snap in with a quarter spin
        gsap.to(ring.current, {
          scale: next === "label" ? 2.6 : next === "hover" ? 0.7 : 1,
          rotate: next === "hover" ? 90 : 0,
          opacity: next === "label" || grab ? 0 : 1,
          duration: 0.25,
          ease: "back.out(2.5)",
        });
        gsap.to(label.current, { scale: next === "label" ? 1 : 0, duration: 0.3, ease: "back.out(2)" });
        gsap.to(hand.current, { scale: grab ? 1 : 0, duration: 0.25, ease: "back.out(2)" });
        gsap.to(dot.current, { opacity: grab ? 0 : 1, duration: 0.2 });
      };

      // ASCII glyph trail: one canvas, particles flicker through glyphs, drift and fade.
      // The rAF loop only runs while particles are alive.
      const cv = trail.current!;
      const ctx = cv.getContext("2d")!;
      const fit = () => {
        const d = devicePixelRatio || 1;
        cv.width = innerWidth * d;
        cv.height = innerHeight * d;
        ctx.setTransform(d, 0, 0, d, 0, 0);
      };
      fit();
      addEventListener("resize", fit);
      const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-pixelify");
      const TRAIL = "@A0D:.\\/|*#%&$<>+=";
      const glyph = () => TRAIL[(Math.random() * TRAIL.length) | 0];
      type P = { x: number; y: number; vx: number; vy: number; born: number; ch: string };
      const ps: P[] = [];
      let lastX = -99;
      let lastY = -99;
      let raf = 0;
      const draw = (now: number) => {
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        ctx.font = `11px ${mono}`;
        ctx.fillStyle = "#fb5500";
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i];
          const age = (now - p.born) / 750;
          if (age >= 1) {
            ps.splice(i, 1);
            continue;
          }
          p.x += p.vx;
          p.y += p.vy;
          if (Math.random() < 0.18) p.ch = glyph(); // flicker
          ctx.globalAlpha = 1 - age * age;
          ctx.fillText(p.ch, p.x, p.y);
        }
        ctx.globalAlpha = 1;
        raf = ps.length ? requestAnimationFrame(draw) : 0;
      };
      const spawnTrail = (x: number, y: number) => {
        if (reduce || Math.hypot(x - lastX, y - lastY) < 7) return;
        lastX = x;
        lastY = y;
        for (let k = 0; k < 2; k++)
          ps.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 14 + 10,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 0.15 + Math.random() * 0.35,
            born: performance.now(),
            ch: glyph(),
          });
        if (ps.length > 160) ps.splice(0, ps.length - 160);
        if (!raf) raf = requestAnimationFrame(draw);
      };
      off.push(() => {
        cancelAnimationFrame(raf);
        removeEventListener("resize", fit);
      });

      on("pointermove", (e) => {
        dx(e.clientX);
        dy(e.clientY);
        rx(e.clientX);
        ry(e.clientY);
        spawnTrail(e.clientX, e.clientY);
        const t = e.target as Element;

        const labelled = t.closest<HTMLElement>("[data-cursor]");
        if (labelled) setMode(labelled.dataset.cursor === "hand" ? "hand" : "label", labelled.dataset.cursor);
        // the 3D keys set body cursor to pointer while hovered
        else if (t.closest("a,button,[draggable=true]") || document.body.style.cursor === "pointer") setMode("hover");
        else setMode("");

        const m = t.closest<HTMLElement>("[data-magnetic]");
        if (magnet && magnet !== m) gsap.to(magnet, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.4)", overwrite: "auto" });
        magnet = m;
        if (m) {
          const r = m.getBoundingClientRect();
          gsap.to(m, { x: (e.clientX - r.left - r.width / 2) * 0.35, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, overwrite: "auto" });
        }

        const tl = t.closest<HTMLElement>("[data-tilt],[data-spot]");
        if (tilted && tilted !== tl && tilted.hasAttribute("data-tilt"))
          gsap.to(tilted, { rotateX: 0, rotateY: 0, duration: 0.8, ease: "power3.out", overwrite: "auto" });
        tilted = tl;
        if (tl) {
          const r = tl.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          tl.style.setProperty("--mx", `${px * 100}%`);
          tl.style.setProperty("--my", `${py * 100}%`);
          if (tl.hasAttribute("data-tilt"))
            gsap.to(tl, { rotateY: (px - 0.5) * 12, rotateX: -(py - 0.5) * 12, transformPerspective: 900, duration: 0.5, overwrite: "auto" });
        }

        // proximity type: weight + lift by distance to cursor (only re-tweens letters whose value changed)
        document.querySelectorAll<HTMLElement>("[data-proximity] [data-letter]").forEach((l) => {
          const r = l.getBoundingClientRect();
          const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
          const k = Math.max(0, 1 - d / 320).toFixed(2);
          if (l.dataset.k === k) return;
          l.dataset.k = k;
          l.toggleAttribute("data-hot", +k > 0.6); // colour comes from CSS, so it follows the theme
          gsap.to(l, { fontWeight: 600 + +k * 300, y: -k * 18, duration: 0.35, overwrite: "auto" });
        });
      });

      on("pointerover", (e) => {
        const t = e.target as Element;
        const el = t.closest<HTMLElement>("[data-scramble]");
        if (el && !el.contains(e.relatedTarget as Node)) scramble(el);
        const hit = t.closest(`${PRESSABLE},[data-scramble]`);
        if (hit && !hit.contains(e.relatedTarget as Node)) sfx.hover();
      });
      on("pointerdown", () => {
        gsap.to(dot.current, { scale: 2.5, duration: 0.15 });
        hand.current!.dataset.grab = "";
      });
      on("pointerup", () => {
        gsap.to(dot.current, { scale: 1, duration: 0.3, ease: "back.out(3)" });
        delete hand.current!.dataset.grab;
      });
    }

    // sound: audio unlocks on the first gesture; presses pop, or play their data-sfx sound
    on("keydown", unlock);
    on("pointerdown", (e) => {
      unlock();
      const el = (e.target as Element).closest<HTMLElement>(PRESSABLE);
      if (!el) return;
      const name = el.dataset.sfx as SfxName | undefined;
      if (name !== undefined && name in sfx) sfx[name]();
      else if (name === undefined) sfx.click(); // data-sfx="" = silent (the handler plays its own sound)
    });

    return () => off.forEach((f) => f());
  }, []);

  return (
    <>
      <SoundToggle />
      <div ref={bar} className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-1.5 origin-left scale-x-0 bg-[repeating-linear-gradient(90deg,var(--color-orange)_0_12px,transparent_12px_16px)]" />
      {/* orange glyph trail (no blend mode, so it stays brand orange everywhere) */}
      <canvas ref={trail} aria-hidden className="cursor-el pointer-events-none fixed inset-0 z-[79] h-full w-full" />
      {/* pixel target reticle: four corner brackets (difference blend keeps it visible on any colour) */}
      <div ref={ring} className="cursor-el pointer-events-none fixed top-0 left-0 z-[80] -mt-5 -ml-5 size-10 mix-blend-difference">
        {["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"].map((c) => (
          <i key={c} className={`absolute size-3 border-white ${c}`} />
        ))}
      </div>
      <div
        ref={label}
        className="cursor-el pointer-events-none fixed top-0 left-0 z-[80] -mt-11 -ml-11 grid size-22 scale-0 place-items-center border-2 border-white bg-orange text-center font-pixel text-[10px] text-white uppercase shadow-[4px_4px_0_#0a0a0a]"
      />
      <div ref={hand} aria-hidden className="group/hand cursor-el pointer-events-none fixed top-0 left-0 z-[82] -mt-4.5 -ml-4.5 size-9 scale-0 drop-shadow-[2px_2px_0_#fb5500]">
        <Sprite art={OPEN} className="size-full animate-[tug_1.1s_ease-in-out_infinite] group-data-[grab]/hand:hidden" />
        <Sprite art={FIST} className="hidden size-full group-data-[grab]/hand:block" />
      </div>
      <div ref={dot} className="cursor-el pointer-events-none fixed top-0 left-0 z-[81] -mt-1 -ml-1 size-2 bg-white mix-blend-difference" />
    </>
  );
}
