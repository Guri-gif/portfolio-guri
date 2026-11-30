import { Achievements, Console, ContactCard, Continue, CopyEmail, InsertCoin, PartyFx, ScrollFx, Works } from "./client";
import { experience, me, skills, stack, stats, values } from "./data";
import { Fx } from "./fx";
import { HEART, Reticle, Sprite, SWORD, TROPHY } from "./pixel";
import { PullCord } from "./theme-ui";

// each experience level drops an item
const ITEM = { Training: SWORD, Current: HEART, Education: TROPHY };
import { StatViz, ValueWidget } from "./widgets";

const nav = [
  ["About", "#about"],
  ["Work", "#work"],
  ["Skills", "#skills"],
  ["Contact", "#contact"],
];

/** Near-black brand colour (relative luminance), e.g. Next.js / Express. */
const isBlack = (hex: string) => {
  const n = parseInt(hex, 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 40;
};

// light cards get an orange-tinted spotlight instead of the default white one
const spot = (bg: string) => (bg.includes("bg-card") ? "[--spot:rgb(251_85_0_/_0.14)]" : "");

/** Arcade section label: "▶ STAGE 02  HOW I WORK" */
function Stage({ n, children }: { n: number; children: string }) {
  return (
    <p className="font-pixel text-xs">
      <span className="text-orange">▶ STAGE 0{n}</span>{" "}
      <span data-scramble className="text-neutral-500 uppercase">
        {children}
      </span>
    </p>
  );
}

function Head({ n, label, children }: { n: number; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 pb-10 md:grid-cols-2 md:pb-16">
      <Stage n={n}>{label}</Stage>
      <p data-reveal className="max-w-xl text-2xl leading-tight font-medium tracking-tight md:text-3xl">
        {children}
      </p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Fx />
      <PullCord />
      <ScrollFx />
      <Achievements />
      <PartyFx />
      {/* floating chrome */}
      <a
        href="#top"
        data-magnetic
        className="fixed top-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-black/30 px-3 py-2 text-sm font-medium text-white backdrop-blur-md dark:bg-white/10"
      >
        <span className="grid size-4 place-items-center rounded-full bg-white font-pixel text-[9px] text-ink">G</span>
        <span className="hidden font-pixel text-xs uppercase sm:inline">{me.short}</span>
      </a>
      <nav className="fixed top-4 right-4 z-50 flex gap-1 rounded-full bg-black/25 p-1 backdrop-blur-md dark:bg-white/10 md:right-auto md:left-1/2 md:-translate-x-1/2">
        {nav.map(([label, href]) => (
          <a
            key={href}
            href={href}
            aria-label={label}
            data-magnetic
            data-scramble
            className="rounded-full px-3 py-1.5 font-pixel text-[10px] text-white uppercase transition-colors hover:bg-orange"
          >
            {label}
          </a>
        ))}
      </nav>

      <main id="top">
        {/* hero: tall section + sticky frame, scrolling here dives the camera into the console screen */}
        <section id="hero" className="relative h-[220svh] bg-hero">
          <div className="sticky top-0 h-svh overflow-hidden">
            <div data-hero-fade className="absolute top-1/2 left-4 z-10 hidden -translate-y-1/2 font-pixel text-xs leading-relaxed uppercase md:block">
              <span className="text-orange">1P</span> Full Stack
              <br />
              Developer
            </div>
            <div data-hero-fade className="absolute top-1/2 right-4 z-10 hidden -translate-y-1/2 text-right font-pixel text-xs leading-relaxed uppercase md:block">
              Next.js <span className="text-orange">◆</span>
              <br />
              MERN
            </div>
            <Console />
          </div>
        </section>

        {/* about */}
        <section id="about" className="px-4 pt-24 md:pt-40">
          <div className="grid gap-6 md:grid-cols-2">
            <Stage n={1}>About</Stage>
            <h1 className="text-3xl leading-[1.1] font-medium tracking-tight indent-16 md:text-5xl md:indent-32">
              {me.summary.lead}
              <span data-words>
                {me.summary.rest.split(" ").map((w, k) => (
                  <span key={k}>{w} </span>
                ))}
              </span>
            </h1>
          </div>
          <div data-stagger className="mt-20 grid border-t border-neutral-200 md:grid-cols-3">
            {stats.map((s, k) => (
              <div
                key={s.value + s.label}
                data-spot
                className="flex min-h-80 flex-col gap-4 overflow-hidden border-neutral-200 p-5 [--spot:rgb(251_85_0_/_0.1)] not-last:border-b md:not-last:border-r md:not-last:border-b-0"
              >
                <span className="font-pixel text-[10px] text-neutral-500">BONUS 0{k + 1}</span>
                <span data-count={s.value} className="-mt-3 font-pixel text-6xl text-orange [text-shadow:4px_4px_0_#6b2400] md:text-7xl">
                  {s.value}
                </span>
                <div className="relative z-[2] flex flex-1 items-center justify-center">
                  <StatViz i={k} />
                </div>
                <span className="flex items-center gap-2 text-sm">
                  <span className="size-1.5 rounded-full bg-orange" />
                  {s.label}
                </span>
              </div>
            ))}
          </div>
          <div className="-mx-4 overflow-hidden border-b border-neutral-200 py-6">
            <div data-marquee className="flex w-max gap-2">
              {[...stack, ...stack].map(({ name, icon }, k) => (
                <div
                  key={k}
                  aria-hidden={k >= stack.length}
                  className="group/tile grid size-28 content-center justify-items-center gap-3 border-2 border-neutral-200 bg-card text-fg transition-all duration-300 hover:-translate-y-2 hover:-rotate-6 hover:border-fg hover:bg-fg hover:text-paper hover:shadow-[4px_4px_0_var(--color-orange)] md:size-36"
                >
                  <svg
                    viewBox="0 0 24 24"
                    role="img"
                    aria-label={name}
                    // black marks (Next.js, Express) follow the theme instead of vanishing on dark
                    fill={isBlack(icon.hex) ? "currentColor" : `#${icon.hex}`}
                    className="size-9 transition-transform duration-300 group-hover/tile:scale-110 md:size-12"
                  >
                    <path d={icon.path} />
                  </svg>
                  <span className="font-pixel text-[10px] text-neutral-500 uppercase transition-colors group-hover/tile:text-paper">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* how I work */}
        <section className="px-4 py-24 md:py-40">
          <Head n={2} label="How I work">
            I treat every feature as a problem to understand first. Each habit is a step toward clarity.
          </Head>
          <div data-stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, k) => (
              <div key={v.title} data-tilt className={`group arcade flex min-h-[420px] flex-col p-4 md:min-h-[480px] ${v.bg} ${spot(v.bg)}`}>
                <Reticle />
                <div className="flex items-center gap-2">
                  {/* player badge: "1P", flips to READY! while hovered */}
                  <span className="grid h-8 w-14 shrink-0 place-items-center bg-white font-pixel text-xs text-ink shadow-[2px_2px_0_rgb(0_0_0_/_0.35)]">
                    <span className="group-hover:hidden">{k + 1}P</span>
                    <span className="hidden animate-pulse text-[9px] text-orange group-hover:inline">READY!</span>
                  </span>
                  <span className="flex-1 bg-white px-3 py-1.5 text-sm font-medium text-ink">{v.title}</span>
                </div>
                <div className="relative z-[2] my-6 flex flex-1 items-center justify-center">
                  <ValueWidget i={k} />
                </div>
                <p className="mb-1.5 font-pixel text-[10px] opacity-70">SPECIAL ABILITY 0{k + 1}</p>
                <p className="text-sm leading-snug">{v.body}</p>
                <p className="mt-3 font-pixel text-[10px] opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="animate-pulse">▶ PLAYER {k + 1} SELECTED</span>
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* work */}
        <section id="work" data-reveal className="scroll-mt-4 px-4">
          <Works />
        </section>

        {/* skills */}
        <section id="skills" className="px-4 py-24 md:py-40">
          <Head n={4} label="Skill tree">
            Every layer of a web app, from the interface down to the database.
          </Head>
          <div className="grid gap-10 md:grid-cols-2">
            <div className="hidden md:flex md:items-start md:gap-24">
              <ol className="space-y-6 font-pixel text-xs">
                {skills.map((s, k) => (
                  <li key={s.name}>[0{k + 1}]</li>
                ))}
              </ol>
              <span aria-hidden data-spin className="inline-block font-pixel text-8xl leading-none">
                {"</>"}
              </span>
            </div>
            <ul data-stagger className="space-y-8">
              {skills.map((s, k) => (
                <li key={s.name} className="group transition-transform duration-500 hover:translate-x-3">
                  <div className="flex items-baseline gap-4">
                    <span className="font-pixel text-xs md:hidden">[0{k + 1}]</span>
                    <span data-scramble className="text-4xl font-medium tracking-tight transition-colors group-hover:text-orange md:text-6xl">
                      {s.name}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.items.map((it, j) => (
                      <span
                        key={it}
                        style={{ transitionDelay: `${j * 30}ms` }}
                        className="border-2 border-neutral-200 px-2.5 py-1 font-pixel text-[10px] text-neutral-500 uppercase transition-all duration-300 group-hover:border-fg group-hover:text-fg hover:-translate-y-1 hover:bg-fg hover:text-paper hover:shadow-[3px_3px_0_var(--color-orange)]"
                      >
                        {it}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* experience */}
        <section id="experience" className="px-4 pb-24 md:pb-40">
          <Head n={5} label="Experience">
            Where I&apos;ve been building, and what I shipped there.
          </Head>
          <div data-stagger className="grid gap-4 lg:grid-cols-3">
            {experience.map((e, k) => {
              const live = e.kicker === "Current";
              return (
                <div key={e.title} data-tilt className={`group arcade flex min-h-[480px] flex-col p-6 ${e.style} ${spot(e.style)}`}>
                  <Reticle />
                  <div className="mb-4 flex items-center justify-between font-pixel text-[10px]">
                    <span className="opacity-60">LEVEL 0{k + 1}</span>
                    {live ? (
                      <span className="flex items-center gap-1.5">
                        <i className="size-1.5 animate-pulse bg-current" />
                        LIVE
                      </span>
                    ) : (
                      <span>★★★ CLEAR!</span>
                    )}
                  </div>
                  <h3 className="text-3xl font-medium">{e.title}</h3>
                  <p className="mt-1 opacity-60">{e.org}</p>
                  <p className={`mt-16 font-pixel text-xs uppercase ${live ? "animate-pulse" : "opacity-60"}`}>{live ? "▶ Now playing" : e.kicker}</p>
                  <p className="text-3xl font-medium md:text-4xl">{e.dates}</p>
                  <p className="mt-8 mb-2 font-pixel text-[10px] opacity-60">QUEST LOG</p>
                  <ul className="space-y-1.5 text-sm">
                    {e.points.map((pt) => (
                      <li key={pt} className="flex gap-2">
                        <span aria-hidden className="font-pixel opacity-60">
                          ▸
                        </span>
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex items-end gap-4 pt-8">
                    <div className="flex-1">
                      {live && (
                        <p className="mb-4 flex items-center gap-2 font-pixel text-xs uppercase">
                          <span className="size-2.5 animate-pulse bg-green-400" />
                          Open to new opportunities
                        </p>
                      )}
                      {/* XP bar: full for cleared levels, a charging wave for the current one */}
                      <p className="mb-1.5 flex justify-between font-pixel text-[10px] opacity-80">
                        <span>XP</span>
                        <span>{live ? "LEVELING UP…" : "MAX"}</span>
                      </p>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 12 }, (_, j) => (
                          <i
                            key={j}
                            className={`h-2.5 flex-1 bg-current ${live ? "animate-[xp_2.4s_ease-in-out_infinite]" : ""}`}
                            style={live ? { animationDelay: `${j * 0.15}s` } : undefined}
                          />
                        ))}
                      </div>
                    </div>
                    <Sprite art={ITEM[e.kicker as keyof typeof ITEM]} outline="#1a1a1a" className={`size-12 shrink-0 ${live ? "animate-pulse" : ""}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* contact */}
        <section id="contact" className="grid gap-4 px-4 pb-24 md:grid-cols-2 md:pb-32">
          <div>
            <p className="mb-4 font-pixel text-xs">
              <span className="text-orange">▶ FINAL STAGE</span> <span className="animate-pulse text-neutral-500">PLAYER 2, PRESS START</span>
            </p>
          <h2 data-rise data-proximity aria-label="Let's talk." className="text-[clamp(88px,15vw,240px)] leading-[0.85] font-semibold tracking-tighter select-none">
            {["Let's", "talk."].map((w) => (
              <span key={w} aria-hidden className="block">
                {[...w].map((ch, k) => (
                  <span key={k} data-letter className="inline-block">
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </h2>
          </div>
          <ContactCard />
        </section>
      </main>

      {/* footer: arcade end screen (always a dark cabinet panel, in both themes) */}
      <footer className="px-4 pb-24">
        <div className="relative overflow-hidden rounded-xl border-4 border-[#1f1f22] bg-[#0a0a0a] text-white shadow-[0_0_0_2px_#fb5500,0_0_48px_rgb(251_85_0_/_0.3)]">
          {/* CRT scanlines */}
          <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,rgb(255_255_255_/_0.035)_0_1px,transparent_1px_3px)]" />
          {/* marquee chase lights */}
          <div aria-hidden className="flex justify-between gap-1 overflow-hidden border-b-2 border-white/10 px-4 py-3">
            {Array.from({ length: 32 }, (_, k) => (
              <i
                key={k}
                className={`size-1.5 shrink-0 animate-pulse rounded-full ${k % 2 ? "bg-orange shadow-[0_0_6px_#fb5500]" : "bg-amber-300 shadow-[0_0_6px_#fcd34d]"}`}
                style={{ animationDelay: `${(k % 4) * -0.5}s` }}
              />
            ))}
          </div>

          <Continue />

          <div className="grid gap-10 border-t-2 border-dashed border-white/15 p-6 md:grid-cols-3 md:p-8">
            <div>
              <p className="mb-4 font-pixel text-xs text-orange">HIGH SCORES</p>
              <ol className="space-y-3 font-pixel text-sm">
                {[
                  ["1ST", "LinkedIn", me.linkedin],
                  ["2ND", "GitHub", me.github],
                ].map(([rank, name, href]) => (
                  <li key={name}>
                    <a href={href} aria-label={name} target="_blank" rel="noopener noreferrer" className="group flex items-baseline gap-3 hover:text-orange">
                      <span className="text-white/40">{rank}</span>
                      <span data-scramble>{name.toUpperCase()}</span>
                      <span className="flex-1 border-b-2 border-dotted border-white/20" />
                      <span className="transition-transform group-hover:translate-x-1">▶</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <p className="mb-4 font-pixel text-xs text-orange">PLAYER 1</p>
              <p className="mb-4 font-mono text-sm break-all">{me.email}</p>
              <CopyEmail />
            </div>
            <div>
              <p className="mb-4 font-pixel text-xs text-orange">POWER-UPS</p>
              <div className="flex flex-wrap gap-2">
                {me.interests.map((x) => (
                  <span
                    key={x}
                    className="border-2 border-white/30 px-2.5 py-1 font-pixel text-xs uppercase transition-all duration-200 hover:-translate-y-1 hover:-rotate-3 hover:border-orange hover:bg-orange hover:shadow-[3px_3px_0_#fff]"
                  >
                    + {x}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t-2 border-white/10 px-6 py-4 font-pixel text-[10px] text-white/50 md:px-8">
            <span>© 2026 {me.name.toUpperCase()}</span>
            <InsertCoin />
            <span>{me.location.toUpperCase()}</span>
          </div>
        </div>
      </footer>
    </>
  );
}
