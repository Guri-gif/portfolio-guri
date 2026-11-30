// Light / dark theme. The no-flash script in layout.tsx sets the initial class before paint;
// this module switches it (with the view-transition reveal + sound) and follows the OS until
// the visitor picks a theme themselves.
import { sfx } from "./sound";

export type Theme = "light" | "dark";
const listeners = new Set<() => void>();

const read = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");
const apply = (t: Theme) => {
  document.documentElement.classList.toggle("dark", t === "dark");
  listeners.forEach((f) => f());
};

/** Store for useSyncExternalStore. */
export const themeStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  get: read,
  server: (): Theme => "light",
};

/**
 * Switch theme. With View Transitions the new theme sweeps out from `origin` as a feathered
 * circle with an orange wavefront ring while the old page recedes (CSS in globals.css);
 * the 3D console runs its own lights-out / tube-flicker choreography inside the reveal.
 */
export function setTheme(next: Theme, origin?: { x: number; y: number }) {
  if (next === read()) return;
  localStorage.setItem("theme", next);
  if (next === "dark") sfx.lightsOff();
  else sfx.lightsOn();

  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) return apply(next);

  root.style.setProperty("--vt-x", `${origin?.x ?? innerWidth / 2}px`);
  root.style.setProperty("--vt-y", `${origin?.y ?? innerHeight / 2}px`);
  const vt = document.startViewTransition(() => {
    root.classList.add("vt-run");
    apply(next);
  });
  vt.finished.finally(() => root.classList.remove("vt-run"));
}

/** Follow OS theme changes until the visitor has chosen one. Returns an unsubscribe. */
export function followSystem() {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const on = (e: MediaQueryListEvent) => {
    if (!localStorage.getItem("theme")) apply(e.matches ? "dark" : "light");
  };
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
