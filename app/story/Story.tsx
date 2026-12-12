"use client";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, Bell, Building2, Check, ChevronDown, Clock, MapPin, Sparkles, Users } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { tStory as s } from "@/lib/strings.bg";

/*
 * Scroll story: one tall section per scene with a sticky 100svh stage.
 * A single rAF loop writes each scene's eased progress into `--p` (0→1); every
 * animation below is plain CSS calc() on that variable, so React never re-renders on scroll.
 */

// ---------- scroll math as CSS strings ----------
const r4 = (n: number) => +n.toFixed(4);
/** Linear 0→1 while --p moves from a to b. */
const T = (a: number, b: number) => `clamp(0, (var(--p) - ${r4(a)}) / ${r4(b - a)}, 1)`;
/** Smoothstep-eased 0→1 over [a, b]. */
const E = (a: number, b: number) => {
  const t = T(a, b);
  return `calc(${t} * ${t} * (3 - 2 * ${t}))`;
};
/** Eased value from → to (with unit) over [a, b]. */
const L = (a: number, b: number, from: number, to: number, unit = "") =>
  `calc(${from}${unit} + ${r4(to - from)}${unit} * ${E(a, b)})`;
/** Visible window: fades in over [a, a+f], out over [b-f, b]. */
const W = (a: number, b: number, f = 0.04) => `calc(${E(a, a + f)} - ${E(b - f, b)})`;

const css = (o: Record<string, string | number>) => o as CSSProperties;

// Scene start times for the clock (one per scene + the end).
const TIMES = [7 * 60 + 40, 8 * 60 + 15, 8 * 60 + 17, 10 * 60 + 30, 18 * 60 + 10, 18 * 60 + 12, 18 * 60 + 12];

export function Story() {
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const scenes = Array.from(el.querySelectorAll<HTMLElement>("[data-scene]"));
    const cur = scenes.map(() => -1);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let lastClock = "";

    const tick = () => {
      raf = 0;
      const vh = innerHeight;
      let moving = false;
      let active = 0;
      scenes.forEach((sc, i) => {
        const r = sc.getBoundingClientRect();
        const span = r.height - vh;
        const target = Math.min(1, Math.max(0, span > 0 ? -r.top / span : 0));
        if (r.top <= vh * 0.5) active = i;
        let next = reduce || cur[i] < 0 ? target : cur[i] + (target - cur[i]) * 0.16;
        if (Math.abs(target - next) < 0.0008) next = target;
        else moving = true;
        if (next !== cur[i]) {
          cur[i] = next;
          sc.style.setProperty("--p", next.toFixed(4));
        }
      });
      const doc = document.documentElement;
      const g = Math.min(1, Math.max(0, scrollY / Math.max(1, doc.scrollHeight - vh)));
      el.style.setProperty("--g", g.toFixed(4));
      const pa = Math.max(0, cur[active]);
      const mins = Math.round(TIMES[active] + (TIMES[active + 1] - TIMES[active]) * pa);
      const txt = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
      if (txt !== lastClock && clock.current) clock.current.textContent = lastClock = txt;
      if (moving) raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    kick();
    return () => {
      removeEventListener("scroll", kick);
      removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} className="story" style={css({ "--g": 0 })}>
      {/* progress + header */}
      <div className="story-progress" aria-hidden />
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))]">
        <Link href="/" aria-label={s.back} className="story-glass flex h-11 w-11 items-center justify-center rounded-full">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <span className="story-glass flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold">
          <Clock size={16} aria-hidden className="opacity-70" />
          <span ref={clock} className="font-[family-name:var(--font-num)] text-[18px] tabular-nums tracking-wide">
            07:40
          </span>
        </span>
      </header>

      <Hero />
      <Problems />
      <Report />
      <City />
      <Fixed />
      <End />
    </div>
  );
}

function Scene({ vh, children, label }: { vh: number; children: ReactNode; label: string }) {
  return (
    <section data-scene aria-label={label} className="relative" style={css({ height: `${vh}svh`, "--p": 0 })}>
      <div className="story-stage sticky top-0 h-svh overflow-hidden">{children}</div>
    </section>
  );
}

function TimeChip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="story-chip inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold" style={style}>
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden />
      {children}
    </div>
  );
}

// ---------- 1. Hero: dawn over the city, then fly into the street ----------
function Hero() {
  return (
    <Scene vh={210} label={s.heroTitle}>
      <div className="absolute inset-0 bg-[linear-gradient(#04060f,#0b1636_55%,#1a2350)]" />
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,#ff8a4c_0%,#ff5e7a_22%,rgba(120,80,200,.35)_45%,transparent_70%)]"
        style={{ opacity: L(0, 0.55, 0.25, 1) }}
      />
      <Stars />
      <div
        className="absolute left-1/2 top-[58%] h-[38vmin] w-[38vmin] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#fff6d6_0%,#ffd27a_35%,#ff9a4a_65%,rgba(255,120,60,0)_72%)] blur-[1px]"
        style={{ transform: `translate(-50%, ${L(0, 0.7, 18, -22, "vh")})` }}
      />
      <Skyline layer={0} style={{ transform: `translateY(${L(0, 1, 0, -6, "vh")}) scale(${L(0, 1, 1, 1.35)})` }} />
      <Skyline layer={1} style={{ transform: `translateY(${L(0, 1, 0, -2, "vh")}) scale(${L(0, 1, 1, 1.9)})` }} />
      <Skyline
        layer={2}
        style={{ transform: `scale(${L(0, 1, 1, 3.4)})`, opacity: `calc(1 - ${E(0.7, 1)})` }}
      />
      <div className="absolute inset-0 flex items-start justify-center px-6 pt-[22svh] [transform-style:preserve-3d]">
        <div
          className="max-w-[900px] text-center"
          style={{
            transform: `translateZ(${L(0, 0.8, 0, 520, "px")}) translateY(${L(0, 0.8, 0, -8, "vh")})`,
            opacity: `calc(1 - ${E(0.3, 0.7)})`,
          }}
        >
          <TimeChip>{s.heroKicker}</TimeChip>
          <h1 className="story-h1 mt-5">{s.heroTitle}</h1>
          <p className="mx-auto mt-4 max-w-[30ch] text-[17px] text-white/75 md:text-[20px]">{s.heroText}</p>
        </div>
      </div>
      <div
        className="story-cue absolute bottom-[calc(28px+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 text-[13px] font-semibold text-white/80"
        style={{ opacity: `calc(1 - ${E(0, 0.12)})` }}
      >
        {s.scroll}
        <ChevronDown size={20} aria-hidden />
      </div>
    </Scene>
  );
}

function Stars() {
  const dots = Array.from({ length: 40 }, (_, i) => {
    const x = (i * 37.7) % 100;
    const y = (i * 23.3) % 45;
    return <span key={i} className="absolute h-[2px] w-[2px] rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, opacity: 0.3 + ((i * 7) % 10) / 15 }} />;
  });
  return (
    <div className="absolute inset-0" style={{ opacity: `calc(1 - ${E(0, 0.45)})` }} aria-hidden>
      {dots}
    </div>
  );
}

/** Small seeded RNG so server and client draw the same skyline. */
function makeRng(start: number) {
  let seed = start;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Deterministic city silhouette (same on server and client). */
function Skyline({ layer, style }: { layer: 0 | 1 | 2; style: CSSProperties }) {
  const rnd = makeRng(11 + layer * 97);
  const base = [150, 105, 60][layer];
  const vary = [120, 110, 70][layer];
  const fill = ["#28284f", "#1a1938", "#0b0b17"][layer];
  const rects: ReactNode[] = [];
  const wins: ReactNode[] = [];
  let x = -10;
  let k = 0;
  while (x < 1210) {
    const w = 46 + rnd() * (layer === 2 ? 110 : 70);
    const h = base + rnd() * vary;
    rects.push(<rect key={`b${k}`} x={x} y={300 - h} width={w} height={h} fill={fill} />);
    if (layer > 0) {
      for (let wy = 300 - h + 14; wy < 290; wy += 18)
        for (let wx = x + 8; wx < x + w - 10; wx += 14)
          if (rnd() > 0.72)
            wins.push(<rect key={`w${k}-${wx}-${wy}`} x={wx} y={wy} width={5} height={8} rx={1} fill={layer === 2 ? "#ffcf70" : "#ffd98a"} opacity={layer === 2 ? 0.9 : 0.45} />);
    }
    x += w + (layer === 2 ? 0 : 2);
    k++;
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 300"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-[42svh] w-full origin-bottom will-change-transform md:h-[46svh]"
      style={style}
    >
      {rects}
      {layer === 1 && (
        // clock tower in the middle of the skyline
        <g fill={fill}>
          <rect x={584} y={40} width={34} height={260} />
          <path d="M578 44 L601 0 L624 44 Z" />
          <circle cx={601} cy={70} r={11} fill="#ffe6a8" opacity={0.85} />
        </g>
      )}
      {wins}
    </svg>
  );
}

// ---------- 2. Problems fly in from the depth ----------
const PROB_POS = [
  { x: "28%", y: "47%", xd: "19%", yd: "30%", rz: -6, rz0: -34, ry: 40 },
  { x: "70%", y: "56%", xd: "81%", yd: "28%", rz: 5, rz0: 28, ry: -40 },
  { x: "32%", y: "66%", xd: "14%", yd: "70%", rz: -3, rz0: -22, ry: 30 },
  { x: "68%", y: "76%", xd: "85%", yd: "70%", rz: 7, rz0: 36, ry: -30 },
  { x: "42%", y: "87%", xd: "50%", yd: "86%", rz: -4, rz0: -18, ry: 20 },
];

function Problems() {
  return (
    <Scene vh={320} label={s.probTitle}>
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_100%,#3a1420_0%,#0c0a12_55%,#06060a_100%)]" />
      <div className="absolute inset-0 [transform-style:preserve-3d]">
        <div
          className="absolute inset-x-0 top-[13svh] px-6 text-center md:top-1/2 md:-translate-y-1/2"
          style={{ opacity: W(0.02, 1.02, 0.1), transform: `translateZ(${L(0.85, 1, 0, 400, "px")})` }}
        >
          <TimeChip>{s.probTime}</TimeChip>
          <h2 className="story-h2 mx-auto mt-4 max-w-[14ch]" style={{ transform: `translateY(${L(0.02, 0.14, 30, 0, "px")})` }}>
            {s.probTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-[26ch] text-[17px] text-white/70 md:text-[20px]" style={{ opacity: E(0.5, 0.62) }}>
            {s.probText}
          </p>
        </div>
        {s.problems.map((p, i) => {
          const pos = PROB_POS[i];
          const a = 0.06 + i * 0.09;
          const b = a + 0.2;
          return (
            <div
              key={p.title}
              className="story-prob absolute left-[var(--x)] top-[var(--y)] md:left-[var(--xd)] md:top-[var(--yd)]"
              style={css({
                "--x": pos.x,
                "--y": pos.y,
                "--xd": pos.xd,
                "--yd": pos.yd,
                opacity: `calc(${E(a, a + 0.06)} - ${E(0.86, 0.98)})`,
                transform: `translate(-50%, -50%) translate3d(0, ${L(a, b, 30, 0, "vh")}, ${L(a, b, -1600, 0, "px")}) translateZ(${L(0.8, 1, 0, 900, "px")}) rotateX(${L(a, b, 55, 0, "deg")}) rotateY(${L(a, b, pos.ry, 0, "deg")}) rotateZ(${L(a, b, pos.rz0, pos.rz, "deg")})`,
              })}
            >
              <div className="flex items-center gap-3 rounded-[18px] bg-white p-3 pr-4 text-[#1c1c1e] shadow-[0_30px_60px_-15px_rgba(0,0,0,.7)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ff3b30]/12 text-[#ff3b30]">
                  <CategoryIcon name={p.icon} size={22} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-tight md:text-[17px]">{p.title}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[13px] text-[#6e6e73]">
                    <Clock size={12} aria-hidden /> {p.meta}
                  </span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Scene>
  );
}

// ---------- 3. Report: phone flies in, screens swap, cards pop out ----------
const SCREENS: [number, number][] = [
  [-1, 0.38],
  [0.38, 0.64],
  [0.64, 2],
];

function Report() {
  return (
    <Scene vh={420} label={s.repTitle}>
      <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_70%_40%,#0e2a5c_0%,#07101f_55%,#05060a_100%)]" />
      <div className="relative mx-auto flex h-full max-w-[1200px] flex-col items-center px-6 pt-[calc(76px+env(safe-area-inset-top))] md:flex-row md:items-center md:justify-between md:gap-16 md:px-12 md:pt-0">
        {/* copy */}
        <div className="w-full text-center md:max-w-[440px] md:text-left" style={{ opacity: E(0, 0.08), transform: `translateY(${L(0, 0.1, 30, 0, "px")})` }}>
          <TimeChip>{s.repTime}</TimeChip>
          <h2 className="story-h2 mt-3 md:mt-5">{s.repTitle}</h2>
          {/* mobile: compact step chips */}
          <div className="mt-4 flex justify-center gap-2 md:hidden">
            {s.steps.map((st, i) => (
              <span
                key={st.title}
                className="rounded-full px-3 py-1.5 text-[14px] font-semibold"
                style={{
                  background: "rgba(255,255,255,.08)",
                  boxShadow: `inset 0 0 0 1.5px rgba(10,132,255, ${W(SCREENS[i][0] + 0.02, SCREENS[i][1] + 0.02, 0.03)})`,
                  opacity: `calc(0.45 + 0.55 * ${W(SCREENS[i][0] + 0.02, SCREENS[i][1] + 0.02, 0.03)})`,
                }}
              >
                {i + 1}. {st.title}
              </span>
            ))}
          </div>
          {/* desktop: step list */}
          <ol className="mt-10 hidden space-y-6 md:block">
            {s.steps.map((st, i) => (
              <li
                key={st.title}
                className="flex gap-4"
                style={{ opacity: `calc(0.3 + 0.7 * ${W(SCREENS[i][0] + 0.02, SCREENS[i][1] + 0.02, 0.03)})` }}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[17px] font-bold">{i + 1}</span>
                <span>
                  <span className="block text-[22px] font-semibold">{st.title}</span>
                  <span className="block text-[17px] text-white/65">{st.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* phone */}
        <div className="relative mt-6 flex flex-1 items-center justify-center [perspective:1200px] md:mt-0 md:flex-none">
          <div
            className="relative [transform-style:preserve-3d]"
            style={{
              transform: `translateY(${L(0, 0.14, 50, 0, "vh")}) rotateX(${L(0, 0.14, 30, 6, "deg")}) rotateY(${L(0, 0.14, -40, -14, "deg")}) rotateY(${L(0.3, 0.9, 0, 14, "deg")}) rotateX(${L(0.3, 0.9, 0, -6, "deg")}) rotateZ(${L(0, 0.14, -8, 0, "deg")})`,
            }}
          >
            <div className="story-phone">
              <div className="story-phone-screen">
                <ScreenShoot />
                <ScreenPin />
                <ScreenSent />
              </div>
            </div>
            {/* pop-out cards */}
            <PopCard
              a={0.48}
              b={0.72}
              className="left-0 top-[24%]"
              to={{ x: "-30%", xd: "-62%", y: "-20%", z: 160, ry: 18 }}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)]/12 text-[var(--accent)]">
                <Users size={18} aria-hidden />
              </span>
              <span>
                <span className="block text-[14px] font-semibold">{s.dupTitle}</span>
                <span className="mt-1 inline-block rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[13px] font-semibold text-white">{s.dupText}</span>
              </span>
            </PopCard>
            <PopCard a={0.7} b={1.2} className="right-0 top-[58%]" to={{ x: "28%", xd: "58%", y: "0%", z: 200, ry: -18 }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff9f0a]/15 text-[#ff9f0a]">
                <Building2 size={18} aria-hidden />
              </span>
              <span>
                <span className="block text-[14px] font-semibold">{s.phoneDept}</span>
                <span className="block text-[13px] text-[#6e6e73]">{s.phoneDeadline}</span>
              </span>
            </PopCard>
          </div>
        </div>
      </div>
    </Scene>
  );
}

function PopCard({
  a,
  b,
  to,
  className,
  children,
}: {
  a: number;
  b: number;
  to: { x: string; xd: string; y: string; z: number; ry: number };
  className: string;
  children: ReactNode;
}) {
  const t = E(a, a + 0.08);
  return (
    <div
      className={`story-pop absolute z-10 ${className}`}
      style={css({
        "--px": to.x,
        "--pxd": to.xd,
        opacity: `calc(${E(a, a + 0.03)} - ${E(b - 0.05, b)})`,
        transform: `translate(calc(var(--tx) * ${t}), calc(${to.y} * ${t})) translateZ(calc(${to.z}px * ${t})) rotateY(calc(${to.ry}deg * ${t})) scale(calc(0.5 + 0.5 * ${t}))`,
      })}
    >
      <div className="flex w-max items-center gap-2.5 rounded-[16px] bg-white p-2.5 pr-3.5 text-[#1c1c1e] shadow-[0_24px_50px_-12px_rgba(0,0,0,.65)]">{children}</div>
    </div>
  );
}

function ScreenShoot() {
  const [a, b] = SCREENS[0];
  return (
    <div className="absolute inset-0 bg-[#0d0d10]" style={{ opacity: W(a, b, 0.03) }}>
      <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <rect width="200" height="400" fill="#3b4252" />
        <rect y="0" width="200" height="140" fill="#9fb4cc" />
        <path d="M0 140 L200 140 L200 400 L0 400 Z" fill="#4a4f59" />
        <path d="M96 140 L104 140 L130 400 L70 400 Z" fill="#5a5f69" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={98 - i * 2} y={160 + i * 60} width={4 + i * 4} height={22 + i * 8} fill="#e8e8e8" opacity={0.8} />
        ))}
        <ellipse cx="108" cy="285" rx="52" ry="20" fill="#1e2026" />
        <ellipse cx="108" cy="281" rx="44" ry="14" fill="#2a2d35" />
        <rect x="20" y="70" width="40" height="70" fill="#6d7f95" />
        <rect x="150" y="50" width="50" height="90" fill="#7d8ea3" />
      </svg>
      {/* focus brackets */}
      <div
        className="absolute left-1/2 top-[70%] h-[22%] w-[62%] rounded-[6px] border-2 border-[#ffd60a]"
        style={{ transform: `translate(-50%, -50%) scale(${L(0.1, 0.2, 1.5, 1)})`, opacity: E(0.1, 0.16) }}
      />
      <div className="absolute inset-x-0 top-[12%] text-center text-[13px] font-semibold text-white">{s.phoneShoot}</div>
      <div className="absolute bottom-[6%] left-1/2 h-14 w-14 -translate-x-1/2 rounded-full border-4 border-white/90 p-1">
        <div className="h-full w-full rounded-full bg-white" style={{ transform: `scale(calc(1 - 0.15 * ${W(0.28, 0.36, 0.03)}))` }} />
      </div>
      <div className="absolute inset-0 bg-white" style={{ opacity: W(0.32, 0.4, 0.03) }} />
    </div>
  );
}

function ScreenPin() {
  const [a, b] = SCREENS[1];
  return (
    <div className="absolute inset-0 bg-[#eef0f3]" style={{ opacity: W(a, b, 0.03) }}>
      <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <rect width="200" height="400" fill="#eceef1" />
        {[
          [10, 20, 70, 90],
          [110, 10, 80, 110],
          [0, 150, 85, 80],
          [120, 160, 80, 70],
          [15, 270, 60, 120],
          [105, 260, 95, 60],
          [120, 345, 70, 60],
        ].map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="4" fill={i === 2 ? "#d7ebd5" : "#e0e3e8"} />
        ))}
        <path d="M0 130 L200 140 M95 0 L100 400 M0 245 L200 240 M0 330 L105 335" stroke="#fff" strokeWidth="12" />
        <path d="M0 130 L200 140 M95 0 L100 400" stroke="#ffe3a3" strokeWidth="6" opacity="0.8" />
      </svg>
      {/* pin drop */}
      <div className="absolute left-1/2 top-[44%]" style={{ transform: `translate(-50%, -100%) translateY(${L(0.4, 0.47, -160, 0, "px")})` }}>
        <MapPin size={44} className="fill-[var(--accent)] text-white drop-shadow-[0_6px_10px_rgba(0,0,0,.35)]" strokeWidth={1.6} aria-hidden />
      </div>
      <div
        className="absolute left-1/2 top-[44%] h-16 w-16 rounded-full border-2 border-[var(--accent)]"
        style={{ transform: `translate(-50%, -50%) scale(${L(0.47, 0.56, 0.2, 1.6)})`, opacity: `calc(${E(0.47, 0.48)} - ${E(0.5, 0.56)})` }}
      />
      {/* AI chip */}
      <div
        className="absolute left-1/2 top-[14%] flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1c1c1e] shadow-lg"
        style={{ transform: `translateX(-50%) scale(${L(0.48, 0.53, 0.4, 1)})`, opacity: E(0.48, 0.5) }}
      >
        <Sparkles size={14} className="text-[#af52de]" aria-hidden /> {s.phoneAi}
      </div>
      <div className="absolute inset-x-3 bottom-3 rounded-[14px] bg-white p-3 text-[#1c1c1e] shadow-lg">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <MapPin size={15} className="text-[var(--accent)]" aria-hidden /> {s.phonePin}
        </div>
        <div className="mt-2 flex h-9 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[13px] font-semibold text-white">{s.steps[2].title}</div>
      </div>
    </div>
  );
}

function ScreenSent() {
  const [a] = SCREENS[2];
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white px-4 text-center text-[#1c1c1e]" style={{ opacity: E(a - 0.015, a + 0.015) }}>
      <div
        className="flex h-16 w-16 items-center justify-center rounded-full bg-[#30d158] text-white"
        style={{ transform: `scale(${L(0.65, 0.72, 0.2, 1)}) rotate(${L(0.65, 0.72, -90, 0, "deg")})` }}
      >
        <Check size={34} strokeWidth={3} aria-hidden />
      </div>
      <div className="mt-4 text-[17px] font-bold">{s.phoneSent}</div>
      <div className="mt-3 w-full space-y-2" style={{ opacity: E(0.7, 0.75), transform: `translateY(${L(0.7, 0.76, 14, 0, "px")})` }}>
        <div className="flex items-center justify-between rounded-[10px] bg-[#f2f2f7] px-3 py-2 text-[12px]">
          <span className="text-[#6e6e73]">{s.phoneStatus}</span>
          <span className="rounded-full bg-[#8e8e93]/15 px-2 py-0.5 font-semibold text-[#6e6e73]">{s.flow[0].title}</span>
        </div>
        <div className="rounded-[10px] bg-[#f2f2f7] px-3 py-2 text-left text-[12px]">
          <div className="font-semibold">{s.phoneDept}</div>
          <div className="text-[#6e6e73]">{s.phoneDeadline}</div>
        </div>
      </div>
    </div>
  );
}

// ---------- 4. City: horizontal pinned flow ----------
function City() {
  const n = s.flow.length;
  return (
    <Scene vh={380} label={s.cityTitle}>
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#0a0f1d_0%,#0b1a2e_50%,#07090f_100%)]" />
      <div className="relative flex h-full flex-col justify-center gap-8 pt-[calc(56px+env(safe-area-inset-top))] md:gap-14">
        <div className="px-6 md:px-[8vw]" style={{ opacity: E(0, 0.08), transform: `translateY(${L(0, 0.1, 40, 0, "px")})` }}>
          <TimeChip>{s.cityTime}</TimeChip>
          <h2 className="story-h2 mt-3 max-w-[18ch]">{s.cityTitle}</h2>
          <p className="mt-3 max-w-[40ch] text-[16px] text-white/65 md:text-[19px]">{s.cityText}</p>
        </div>
        <div className="relative [perspective:1400px]">
          <div
            className="flex w-max gap-4 pl-6 pr-[10vw] [transform-style:preserve-3d] md:gap-6 md:pl-[8vw]"
            style={{ transform: `translateX(calc((100vw - 100%) * ${E(0.1, 0.92)}))` }}
          >
            {/* connector line */}
            <div className="pointer-events-none absolute left-6 right-[10vw] top-[34px] h-[3px] rounded-full bg-white/10 md:left-[8vw]" aria-hidden>
              <div className="h-full origin-left rounded-full bg-[linear-gradient(90deg,#8e8e93,#0a84ff,#ff9f0a,#30d158,#248a3d)]" style={{ transform: `scaleX(${E(0.08, 0.95)})` }} />
            </div>
            {s.flow.map((f, i) => {
              const on = 0.08 + (i / n) * 0.82;
              const color = `var(--s-${f.status})`;
              return (
                <div
                  key={f.status}
                  className="relative w-[72vw] max-w-[330px] md:w-[30vw] md:max-w-[380px]"
                  style={{
                    opacity: `calc(0.35 + 0.65 * ${E(on - 0.04, on + 0.02)})`,
                    transform: `translateY(${L(on - 0.06, on + 0.04, 40, 0, "px")}) rotateY(${L(on - 0.08, on + 0.04, -25, 0, "deg")})`,
                  }}
                >
                  <div className="relative z-10 mb-5 flex h-[70px] items-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full text-white ring-4 ring-[#0a1220]" style={{ background: color }}>
                      {i < n - 1 ? <span className="text-[14px] font-bold">{i + 1}</span> : <Check size={18} strokeWidth={3} aria-hidden />}
                    </span>
                  </div>
                  <div className="rounded-[22px] bg-white p-5 text-[#1c1c1e] shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)] md:p-6">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold"
                      style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                      {f.title}
                    </span>
                    <div className="mt-4 text-[22px] font-bold tracking-tight md:text-[26px]">{f.title}</div>
                    <div className="mt-1 text-[15px] text-[#6e6e73] md:text-[17px]">{f.text}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Scene>
  );
}

// ---------- 5. Fixed: before/after wipe, push, confirm ----------
function Fixed() {
  return (
    <Scene vh={340} label={s.fixTitle}>
      <div className="absolute inset-0 bg-[linear-gradient(#1b1030_0%,#3a1838_45%,#120c18_100%)]" />
      <div className="relative mx-auto flex h-full max-w-[1200px] flex-col items-center px-6 pt-[calc(76px+env(safe-area-inset-top))] md:flex-row-reverse md:items-center md:justify-between md:gap-16 md:px-12 md:pt-0">
        <div className="w-full text-center md:max-w-[420px] md:text-left" style={{ opacity: E(0, 0.08) }}>
          <TimeChip>{s.fixTime}</TimeChip>
          <h2 className="story-h2 mt-3 md:mt-5">{s.fixTitle}</h2>
          <p className="mx-auto mt-3 max-w-[32ch] text-[16px] text-white/65 md:mx-0 md:text-[19px]" style={{ opacity: E(0.55, 0.65) }}>
            {s.fixText}
          </p>
        </div>

        <div className="relative mt-6 w-full max-w-[560px] flex-1 [perspective:1200px] md:mt-0 md:flex-none">
          {/* push notification */}
          <div
            className="absolute inset-x-2 top-0 z-20 flex items-center gap-3 rounded-[18px] bg-white/85 p-3 text-[#1c1c1e] shadow-[0_20px_40px_-10px_rgba(0,0,0,.6)] backdrop-blur-xl"
            style={{ opacity: `calc(${E(0.48, 0.53)} - ${E(0.92, 1)})`, transform: `translateY(${L(0.48, 0.56, -60, -12, "px")}) scale(${L(0.48, 0.56, 0.9, 1)})` }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent)] text-white">
              <Bell size={20} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[12px] text-[#6e6e73]">{s.pushApp}</span>
              <span className="block text-[14px] font-semibold leading-tight">{s.push}</span>
            </span>
          </div>

          <div
            className="relative mt-10 aspect-[4/3] w-full overflow-hidden rounded-[24px] shadow-[0_40px_80px_-20px_rgba(0,0,0,.8)]"
            style={{ transform: `rotateX(${L(0, 0.14, 40, 0, "deg")}) translateY(${L(0, 0.14, 80, 0, "px")})`, opacity: E(0, 0.06) }}
          >
            <StreetArt fixed={false} />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${L(0.14, 0.44, 100, 0, "%")})` }}>
              <StreetArt fixed />
            </div>
            <div
              className="absolute inset-y-0 w-[3px] bg-white shadow-[0_0_20px_rgba(255,255,255,.8)]"
              style={{ left: L(0.14, 0.44, 100, 0, "%"), opacity: `calc(${E(0.13, 0.15)} - ${E(0.42, 0.45)})` }}
            />
            <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur" style={{ opacity: `calc(1 - ${E(0.3, 0.4)})` }}>
              {s.before}
            </span>
            <span className="absolute right-3 top-3 rounded-full bg-[#30d158] px-2.5 py-1 text-[12px] font-semibold text-white" style={{ opacity: E(0.22, 0.3) }}>
              {s.after}
            </span>
          </div>

          {/* confirm button */}
          <div className="relative mx-auto mt-5 h-[52px] w-full max-w-[320px]" style={{ opacity: E(0.6, 0.65), transform: `translateY(${L(0.6, 0.66, 20, 0, "px")})` }}>
            <div
              className="absolute inset-0 flex items-center justify-center gap-2 rounded-[14px] bg-[var(--accent)] text-[17px] font-semibold text-white"
              style={{ opacity: `calc(1 - ${E(0.74, 0.77)})`, transform: `scale(calc(1 - 0.05 * ${W(0.7, 0.78, 0.03)}))` }}
            >
              {s.confirm}
            </div>
            <div
              className="absolute inset-0 flex items-center justify-center gap-2 rounded-[14px] bg-[#248a3d] text-[17px] font-semibold text-white"
              style={{ opacity: E(0.74, 0.77) }}
            >
              <Check size={20} strokeWidth={3} aria-hidden /> {s.confirmed}
            </div>
            {/* burst */}
            {Array.from({ length: 14 }, (_, i) => {
              const ang = (i / 14) * Math.PI * 2;
              const d = 70 + (i % 3) * 30;
              const colors = ["#30d158", "#0a84ff", "#ffd60a", "#ff9f0a", "#ffffff"];
              return (
                <span
                  key={i}
                  aria-hidden
                  className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full"
                  style={{
                    background: colors[i % colors.length],
                    opacity: W(0.76, 0.9, 0.04),
                    transform: `translate(-50%, -50%) translate(calc(${r4(Math.cos(ang) * d * 1.8)}px * ${E(0.76, 0.88)}), calc(${r4(Math.sin(ang) * d)}px * ${E(0.76, 0.88)}))`,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </Scene>
  );
}

function StreetArt({ fixed }: { fixed: boolean }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id={fixed ? "glowOn" : "glowOff"} cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#ffe08a" stopOpacity={fixed ? 0.75 : 0} />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill={fixed ? "#2a2148" : "#17142a"} />
      <rect x="0" y="40" width="70" height="120" fill={fixed ? "#3b3060" : "#221d3a"} />
      <rect x="300" y="20" width="100" height="140" fill={fixed ? "#3b3060" : "#221d3a"} />
      {fixed && [0, 1, 2].map((i) => <rect key={i} x={318 + i * 26} y="50" width="10" height="14" fill="#ffd98a" opacity="0.8" />)}
      <path d="M0 160 L400 160 L400 300 L0 300 Z" fill={fixed ? "#4a4560" : "#2b2838"} />
      <path d="M190 160 L210 160 L250 300 L150 300 Z" fill={fixed ? "#57526e" : "#33303f"} />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={197 - i * 3} y={175 + i * 40} width={6 + i * 6} height={18 + i * 6} fill="#f2f2f2" opacity={fixed ? 0.9 : 0.35} />
      ))}
      {!fixed && (
        <>
          <ellipse cx="235" cy="245" rx="55" ry="18" fill="#121018" />
          <ellipse cx="235" cy="242" rx="46" ry="12" fill="#1c1a24" />
        </>
      )}
      {/* lamp */}
      <rect x="92" y="60" width="6" height="110" fill="#0f0d18" />
      <path d="M95 60 Q95 46 120 46 L132 46" stroke="#0f0d18" strokeWidth="6" fill="none" />
      <rect x="124" y="44" width="22" height="9" rx="3" fill={fixed ? "#fff3c4" : "#3a3646"} />
      <path d="M135 53 L60 300 L230 300 Z" fill={`url(#${fixed ? "glowOn" : "glowOff"})`} />
      {fixed && (
        <g transform="translate(340 220)">
          <circle r="22" fill="#30d158" />
          <path d="M-9 0 L-2 7 L10 -7" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

// ---------- 6. Promise: a square turns and fills the screen ----------
function End() {
  return (
    <Scene vh={230} label={s.endTitle}>
      <div className="absolute inset-0 bg-[#05060a]" />
      <div
        className="absolute left-1/2 top-1/2 h-[30vmin] w-[30vmin] bg-[var(--accent)]"
        style={{
          transform: `translate(-50%, -50%) rotate(${L(0, 0.55, 45, 0, "deg")}) scale(${L(0, 0.6, 0.25, 8)})`,
          borderRadius: L(0, 0.55, 28, 2, "%"),
        }}
      />
      <div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ opacity: E(0.5, 0.66), transform: `translateY(${L(0.5, 0.7, 40, 0, "px")}) scale(${L(0.5, 0.7, 0.94, 1)})` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
        <img src="/icons/icon-180.png" alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-[18px] shadow-[0_20px_40px_-10px_rgba(0,0,0,.45)]" />
        <h2 className="story-h1 mt-5 max-w-[14ch]">{s.endTitle}</h2>
        <p className="mt-4 max-w-[34ch] text-[17px] text-white/85 md:text-[20px]">{s.endText}</p>
        <div className="mt-8 flex w-full max-w-[420px] flex-col gap-3 sm:flex-row">
          <Link href="/report" className="flex h-[54px] w-full items-center sm:flex-1 justify-center rounded-[14px] bg-white text-[17px] font-semibold text-[#0a84ff] shadow-lg">
            {s.ctaReport}
          </Link>
          <Link href="/" className="flex h-[54px] w-full items-center sm:flex-1 justify-center rounded-[14px] bg-white/18 text-[17px] font-semibold text-white">
            {s.ctaMap}
          </Link>
        </div>
      </div>
    </Scene>
  );
}
