"use client";

import gsap from "gsap";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { followSystem, setTheme, themeStore } from "./theme";

const LEN = 92; // resting cable length (px)
const PULL = 70; // pull further than this to flip the lights
const TOP = 7; // cable starts under the mount plate

/** Coiled arcade cable from the mount to (x2, y2): coils taper at the ends and flatten as it stretches. */
function coil(x2: number, y2: number) {
  const dx = x2 - 20;
  const dy = y2 - TOP;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const turns = 12;
  const amp = Math.max(1, 4.2 * Math.min(1, (LEN - TOP) / len) ** 1.5);
  const steps = turns * 8;
  let d = `M20,${TOP}`;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const s = Math.sin(t * turns * Math.PI * 2) * amp * Math.min(1, t * 7, (1 - t) * 7);
    d += ` L${(20 + dx * t + nx * s).toFixed(1)},${(TOP + dy * t + ny * s).toFixed(1)}`;
  }
  return d;
}

/**
 * Arcade-style light switch hanging from the top of the page: a coiled cable ending in a ball-top
 * joystick handle with a status LED and a "PULL" cabinet tag. Drag it down past the threshold (or tap,
 * or Enter/Space) to switch theme; it springs back with an elastic sway. The theme reveal starts here.
 */
export function PullCord() {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, themeStore.server);
  const [used, setUsed] = useState(false);
  const cable = useRef<SVGPathElement>(null);
  const shine = useRef<SVGPathElement>(null);
  const bead = useRef<HTMLButtonElement>(null);
  const pos = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => followSystem(), []);

  const draw = () => {
    const { x, y } = pos.current;
    const d = coil(20 + x, LEN + y);
    cable.current?.setAttribute("d", d);
    shine.current?.setAttribute("d", d);
    if (bead.current) bead.current.style.transform = `translate(${x}px, ${y}px) rotate(${-x * 0.8}deg)`;
  };
  const release = () => gsap.to(pos.current, { x: 0, y: 0, duration: 1.5, ease: "elastic.out(1, 0.28)", onUpdate: draw, overwrite: true });
  const flip = () => {
    const r = bead.current!.getBoundingClientRect();
    setUsed(true);
    setTheme(themeStore.get() === "dark" ? "light" : "dark", { x: r.left + r.width / 2, y: r.top + 24 });
  };
  const tug = () =>
    gsap.to(pos.current, {
      y: PULL + 18,
      x: 4,
      duration: 0.16,
      ease: "power2.in",
      onUpdate: draw,
      overwrite: true,
      onComplete: () => {
        flip();
        release();
      },
    });

  const next = theme === "dark" ? "light" : "dark";
  const rest = coil(20, LEN);
  return (
    <>
      <div className="fixed top-0 left-[76px] z-[60] h-0 w-10 md:right-28 md:left-auto">
        {/* mount plate with two screws */}
        <span aria-hidden className="absolute top-0 left-1 flex h-2.5 w-8 items-center justify-between rounded-b-md bg-neutral-800 px-1 shadow-md dark:bg-neutral-600">
          <i className="size-1 rounded-full bg-neutral-400" />
          <i className="size-1 rounded-full bg-neutral-400" />
        </span>
        <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width="40" height="1" aria-hidden>
          <path ref={cable} d={rest} fill="none" className="stroke-neutral-800 dark:stroke-neutral-500" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <path ref={shine} d={rest} fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="0.8" strokeLinejoin="round" transform="translate(-0.6,-0.6)" />
        </svg>
        <button
          ref={bead}
          aria-label={`Switch to ${next} mode`}
          data-cursor="hand"
          data-sfx="tick"
          className="group absolute -left-2 flex w-14 origin-top touch-none flex-col items-center"
          style={{ top: LEN - 2 }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, moved: false };
            gsap.killTweensOf(pos.current);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (Math.hypot(dx, dy) > 4) d.moved = true;
            pos.current.x = dx * 0.35;
            pos.current.y = Math.max(-8, Math.min(150, dy));
            draw();
          }}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (!d) return;
            if (!d.moved) return void tug();
            if (pos.current.y > PULL) flip();
            release();
          }}
          onPointerCancel={() => {
            drag.current = null;
            release();
          }}
          onClick={(e) => {
            if (e.detail === 0) tug(); // keyboard (Enter / Space)
          }}
        >
          {/* joystick shaft + collar with a status LED */}
          <span className="h-2 w-1.5 bg-gradient-to-r from-neutral-700 via-neutral-500 to-neutral-800" />
          <span className="relative flex h-2 w-6 items-center justify-center rounded-sm bg-gradient-to-b from-neutral-700 to-neutral-950 shadow">
            <i className="size-1 rounded-full bg-green-400 shadow-[0_0_6px_2px_rgb(74_222_128_/_0.8)] transition-colors duration-700 dark:bg-amber-400 dark:shadow-[0_0_6px_2px_rgb(251_191_36_/_0.9)]" />
          </span>
          {/* glossy ball-top: radial highlight, squishes when pressed, glows like a lit button at night */}
          <span
            className="-mt-0.5 size-8 rounded-full shadow-[inset_-3px_-4px_6px_rgb(0_0_0_/_0.35),0_6px_10px_rgb(0_0_0_/_0.25)] transition-[scale,box-shadow] duration-150 group-hover:scale-105 group-active:scale-90 dark:shadow-[inset_-3px_-4px_6px_rgb(0_0_0_/_0.35),0_0_22px_6px_rgb(229_72_59_/_0.55)]"
            style={{ background: "radial-gradient(circle at 34% 28%, #fff 0 7%, #ff9a8c 13%, #e5483b 45%, #7d150d 100%)" }}
          />
          {/* cabinet tag */}
          <span
            className={`mt-1.5 -rotate-6 border-2 border-ink bg-[#f2c230] px-1.5 py-px font-pixel text-[8px] leading-tight text-ink shadow-[2px_2px_0_#0a0a0a] transition-opacity duration-500 ${used ? "opacity-0" : "opacity-100"}`}
          >
            PULL
          </span>
        </button>
      </div>
      <div className="vt-ring" aria-hidden />
    </>
  );
}
