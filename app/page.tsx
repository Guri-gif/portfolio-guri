import { Console, CopyEmail, ScrollFx, Works } from "./client";
import { experience, me, skills, stack, stats, values } from "./data";
import { Fx } from "./fx";
import { StatViz, ValueWidget } from "./widgets";

const nav = [
  ["About", "#about"],
  ["Work", "#work"],
  ["Skills", "#skills"],
  ["Contact", "#contact"],
];

// light cards get an orange-tinted spotlight instead of the default white one
const spot = (bg: string) => (bg.includes("bg-card") ? "[--spot:rgb(251_85_0_/_0.14)]" : "");

function Head({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 pb-10 md:grid-cols-2 md:pb-16">
      <p data-scramble className="font-mono text-sm text-neutral-500">
        {label}
      </p>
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
      <ScrollFx />
      {/* floating chrome */}
      <a
        href="#top"
        data-magnetic
        className="fixed top-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-black/30 px-3 py-2 text-sm font-medium text-white backdrop-blur-md"
      >
        <span className="grid size-4 place-items-center rounded-full bg-white font-pixel text-[9px] text-ink">G</span>
        <span className="hidden sm:inline">{me.short}</span>
      </a>
      <nav className="fixed top-4 right-4 z-50 flex gap-1 rounded-full bg-black/25 p-1 backdrop-blur-md md:right-auto md:left-1/2 md:-translate-x-1/2">
        {nav.map(([label, href]) => (
          <a
            key={href}
            href={href}
            aria-label={label}
            data-magnetic
            data-scramble
            className="rounded-full px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white hover:text-ink"
          >
            {label}
          </a>
        ))}
      </nav>

      <main id="top">
        {/* hero: tall section + sticky frame, scrolling here dives the camera into the console screen */}
        <section id="hero" className="relative h-[220svh] bg-hero">
          <div className="sticky top-0 h-svh overflow-hidden">
            <div data-hero-fade className="absolute top-1/2 left-4 z-10 hidden -translate-y-1/2 text-sm leading-snug md:block">
              Full Stack
              <br />
              Developer
            </div>
            <div data-hero-fade className="absolute top-1/2 right-4 z-10 hidden -translate-y-1/2 text-right text-sm leading-snug md:block">
              Next.js
              <br />
              MERN
            </div>
            <Console />
          </div>
        </section>

        {/* about */}
        <section id="about" className="px-4 pt-24 md:pt-40">
          <div className="grid gap-6 md:grid-cols-2">
            <p data-scramble className="font-mono text-sm text-neutral-500">
              About
            </p>
            <h1 className="text-3xl leading-[1.1] font-medium tracking-tight indent-16 md:text-5xl md:indent-32">
              {me.summary.lead}
              <span data-words className="text-neutral-400">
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
                <span data-count={s.value} className="text-6xl font-medium tracking-tight md:text-7xl">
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
              {[...stack, ...stack].map((t, k) => (
                <div
                  key={k}
                  aria-hidden={k >= stack.length}
                  className="grid size-28 place-items-center rounded-lg bg-card font-medium text-neutral-500 transition-all duration-300 hover:-translate-y-2 hover:-rotate-6 hover:bg-ink hover:text-white md:size-36 md:text-lg"
                >
                  {t}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* how I work */}
        <section className="px-4 py-24 md:py-40">
          <Head label="How I work">I treat every feature as a problem to understand first. Each habit is a step toward clarity.</Head>
          <div data-stagger className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, k) => (
              <div key={v.title} data-tilt className={`flex min-h-[420px] flex-col rounded-lg p-4 md:min-h-[480px] ${v.bg} ${spot(v.bg)}`}>
                <div className="flex items-center gap-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-sm text-ink">{k + 1}</span>
                  <span className="flex-1 rounded-md bg-white px-3 py-1.5 text-sm font-medium text-ink">{v.title}</span>
                </div>
                <div className="relative z-[2] my-6 flex flex-1 items-center justify-center">
                  <ValueWidget i={k} />
                </div>
                <p className="text-sm leading-snug">{v.body}</p>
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
          <Head label="Skills">Every layer of a web app, from the interface down to the database.</Head>
          <div className="grid gap-10 md:grid-cols-2">
            <div className="hidden md:flex md:items-start md:gap-24">
              <ol className="space-y-6 font-mono text-sm">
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
                    <span className="font-mono text-sm md:hidden">[0{k + 1}]</span>
                    <span data-scramble className="text-4xl font-medium tracking-tight transition-colors group-hover:text-orange md:text-6xl">
                      {s.name}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.items.map((it, j) => (
                      <span
                        key={it}
                        style={{ transitionDelay: `${j * 30}ms` }}
                        className="rounded-full border border-neutral-200 px-2.5 py-1 font-mono text-xs text-neutral-500 transition-all duration-300 group-hover:border-ink group-hover:text-ink hover:-translate-y-1 hover:bg-ink hover:text-white"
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
          <Head label="Experience">Where I&apos;ve been building, and what I shipped there.</Head>
          <div data-stagger className="grid gap-2 lg:grid-cols-3">
            {experience.map((e) => (
              <div key={e.title} data-tilt className={`flex min-h-[480px] flex-col rounded-lg p-6 ${e.style} ${spot(e.style)}`}>
                <h3 className="text-3xl font-medium tracking-tight">{e.title}</h3>
                <p className="mt-1 opacity-60">{e.org}</p>
                <p className="mt-16 opacity-60">{e.kicker}</p>
                <p className="text-3xl font-medium tracking-tight md:text-4xl">{e.dates}</p>
                <ul className="mt-8 list-disc space-y-1.5 pl-5 text-sm">
                  {e.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                {e.kicker === "Current" && (
                  <p className="mt-auto flex items-center gap-2 pt-8 text-sm">
                    <span className="size-2.5 animate-pulse rounded-full bg-green-400" />
                    Open to new opportunities
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* contact */}
        <section id="contact" className="grid gap-2 px-4 pb-24 md:grid-cols-2 md:pb-32">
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
          <div data-reveal data-tilt className="flex min-h-[360px] flex-col justify-between rounded-lg bg-olive p-6 text-white">
            <p className="text-4xl leading-tight font-medium tracking-tight md:text-5xl">
              Got something to build?
              <br />
              Let&apos;s talk.
            </p>
            <div className="relative z-[2] mt-10 grid gap-2 sm:grid-cols-2">
              <a href={`mailto:${me.email}`} data-magnetic className="rounded-md bg-white py-3 text-center font-medium text-ink hover:bg-neutral-100">
                Email me
              </a>
              <a href={me.resume} download data-magnetic className="rounded-md bg-orange py-3 text-center font-medium text-white hover:brightness-110">
                Download résumé
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200 px-4 py-10">
        <div className="grid gap-10 text-sm md:grid-cols-3">
          <div>
            <p className="mb-3 text-neutral-500">Socials</p>
            <ul className="space-y-1">
              {[
                ["LinkedIn", me.linkedin],
                ["GitHub", me.github],
              ].map(([name, href]) => (
                <li key={name}>
                  <a href={href} aria-label={name} target="_blank" rel="noopener noreferrer" data-scramble data-magnetic className="inline-block hover:text-orange">
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 text-neutral-500">Contact</p>
            <p className="mb-3">E: {me.email}</p>
            <CopyEmail />
          </div>
          <div>
            <p className="mb-3 text-neutral-500">Off the keyboard</p>
            <div className="flex flex-wrap gap-2">
              {me.interests.map((x) => (
                <span key={x} className="rounded-md bg-card px-3 py-1.5 transition-all duration-300 hover:-rotate-6 hover:bg-orange hover:text-white">
                  {x}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-16 flex justify-between text-xs text-neutral-500">
          <span>© 2026 {me.name}</span>
          <span>{me.location}</span>
        </div>
      </footer>
    </>
  );
}
