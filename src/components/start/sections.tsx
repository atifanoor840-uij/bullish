import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown, MessageCircle } from "lucide-react";
import { faqs } from "@/lib/site-data";
import {
  assets,
  changePct,
  fmtPrice,
  getAsset,
  getQuote,
  useQuotes,
  type Asset,
  type AssetClass,
} from "@/lib/live-prices";
import { Logo } from "@/components/site/primitives";
import { AssetIcon, Spark } from "@/components/site/markets";
import { steps } from "@/components/site/pricing";
import { features } from "@/components/site/comparison";
import { LegalText, YouTubeButton, footerCols } from "@/components/site/bottom";
import { Wrap, btnGlass, btnWhite, card, external, h2, localHref } from "./ui";

const h3 = "text-2xl leading-tight font-semibold";
const body = "mt-2.5 leading-relaxed text-white/70";

/** Copy for a feature shared with the main homepage. */
const feature = (t: string) => features.find((f) => f.t === t) ?? features[0]!;

/* ---------------- Why Bullish4ex: bento grid ---------------- */

function Meter({
  name,
  used,
  of,
  good = false,
}: {
  name: string;
  used: number;
  of: number;
  good?: boolean;
}) {
  return (
    <div>
      <p className="flex justify-between text-sm tabular-nums">
        <span className="text-white/75">{name}</span>
        <span className="font-semibold">
          {used}% <span className="font-normal text-white/60">of {of}%</span>
        </span>
      </p>
      <div className="mt-2 h-2 rounded-full bg-white/10">
        <div
          className={`h-full rounded-full ${good ? "bg-offer" : "bg-[#4d7dff]"}`}
          style={{ width: `${(used / of) * 100}%` }}
        />
      </div>
    </div>
  );
}

function GoldCard() {
  const gold = getAsset("XAU/USD");
  const q = getQuote(useQuotes(), gold.symbol);
  const c = changePct(q);
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d1226]/90 p-5">
      <div className="flex items-center gap-3">
        <AssetIcon a={gold} />
        <span className="text-lg font-semibold">{gold.symbol}</span>
        <span className="ml-auto rounded-md bg-white/10 px-2 py-1 text-xs font-medium">Demo</span>
      </div>
      <p className="mt-4 text-4xl font-semibold tracking-tight tabular-nums">
        {fmtPrice(gold.symbol, q.price)}
      </p>
      <dl className="mt-4 text-sm">
        {[
          ["24h change", `${c >= 0 ? "+" : ""}${c.toFixed(2)}%`],
          ["Spread", gold.spread],
          ["Leverage", gold.leverage],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between border-t border-white/10 py-2.5">
            <dt className="text-white/70">{k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const PLATFORMS = ["MetaTrader 5", "MetaTrader 4"];
const chipRows = [0, 1, 2, 3].map((r) => assets.filter((_, i) => i % 4 === r));

export function StartWhy() {
  const rules = feature("Clear Trading Rules");
  const sim = feature("Simulated Environment");
  const fast = feature("Fast Account Delivery");
  const time = feature("No Time Limits");
  return (
    <section id="why" className="scroll-mt-16 pt-16 md:pt-24">
      <Wrap>
        <h2 className={`${h2} mx-auto max-w-3xl text-center`}>
          Everything you need to prove your edge
        </h2>

        <div className="mt-12 grid gap-4 lg:grid-cols-12">
          <div className={`${card} p-6 sm:p-7 lg:col-span-5`}>
            <h3 className={h3}>{rules.t}</h3>
            <p className={body}>{rules.d}</p>
            <div className="mt-7 space-y-5 rounded-2xl border border-white/10 bg-[#0d1226] p-5">
              <Meter name="Reward target" used={4.2} of={6} good />
              <Meter name="Daily drawdown" used={1.1} of={4} />
              <Meter name="Max drawdown" used={1.8} of={6} />
              <p className="text-xs text-white/60">Example 2-Step account, stage 1</p>
            </div>
          </div>

          <div
            className={`${card} grid items-center gap-7 bg-[radial-gradient(circle_at_70%_40%,#12307f,transparent_60%)] p-6 sm:grid-cols-[1fr_17.5rem] sm:p-7 lg:col-span-7`}
          >
            <div>
              <h3 className="text-3xl leading-tight font-semibold">{sim.t}</h3>
              <p className={body}>{sim.d}</p>
              <a
                href="#markets"
                className="mt-5 inline-flex items-center gap-1.5 font-semibold text-[#8fb0ff] hover:text-white"
              >
                See the markets <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
            <GoldCard />
          </div>

          <div className={`${card} flex flex-col lg:col-span-7`}>
            <div className="mask-fade-x space-y-3.5 overflow-hidden pt-8" aria-hidden>
              {chipRows.map((row, r) => (
                <div
                  key={r}
                  className="marquee gap-3"
                  style={{
                    ["--marquee-duration" as string]: `${38 + r * 7}s`,
                    animationDirection: r % 2 ? "reverse" : "normal",
                  }}
                >
                  {[...row, ...row, ...row, ...row].map((a, i) => (
                    <span
                      key={i}
                      className="flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#12172b] py-2 pr-5 pl-2.5 whitespace-nowrap"
                    >
                      <AssetIcon a={a} />
                      <span className="font-semibold">{a.symbol}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-auto p-6 pt-7 sm:p-7">
              <h3 className={h3}>One account, every market</h3>
              <p className={body}>
                200+ simulated instruments across forex, metals, indices, energy and crypto.
              </p>
            </div>
          </div>

          <div
            className={`${card} flex flex-col bg-[radial-gradient(ellipse_90%_60%_at_50%_100%,#17368f,transparent)] p-6 sm:p-7 lg:col-span-5`}
          >
            <h3 className={h3}>Trade on the platform you know</h3>
            <p className={body}>On desktop, web and mobile.</p>
            <ul className="mt-7 grid flex-1 gap-3">
              {PLATFORMS.map((p) => (
                <li
                  key={p}
                  className="flex min-h-16 items-center justify-center rounded-xl border border-white/10 bg-[#11172c]/90 text-xl font-semibold"
                >
                  {p}
                </li>
              ))}
            </ul>
          </div>

          {[
            { ...fast, img: "/start/glass.webp", href: "#challenges" },
            { ...time, img: "/start/cta.webp", href: "#how" },
          ].map((f) => (
            <a
              key={f.t}
              href={f.href}
              className={`${card} group flex min-h-72 flex-col justify-end p-6 sm:p-7 lg:col-span-4`}
            >
              <img
                src={f.img}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-[#070a16] via-[#070a16]/70 to-transparent" />
              <h3 className={`${h3} relative`}>{f.t}</h3>
              <p className={`${body} relative !text-white/80`}>{f.d}</p>
            </a>
          ))}
          <a
            href="/contact"
            className={`${card} group flex min-h-72 flex-col justify-end bg-[radial-gradient(circle_at_80%_10%,#2b5cf0,#0f1f57_45%,#0b0f20_80%)] p-6 sm:p-7 lg:col-span-4`}
          >
            <span className="absolute top-6 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#0a0c14]">
              <MessageCircle className="h-6 w-6" />
            </span>
            <h3 className={h3}>Questions? Ask support</h3>
            <p className={`${body} !text-white/80`}>
              Reach the team by chat or from your dashboard.
            </p>
          </a>

          <div
            className={`${card} flex flex-wrap items-center gap-x-12 gap-y-5 bg-[linear-gradient(100deg,#2450d6,#0f1e54_45%,#0c1124)] p-6 sm:p-8 lg:col-span-12`}
          >
            <p className="text-7xl leading-none font-semibold tracking-tight sm:text-8xl">
              14<span className="ml-1 text-3xl text-[#a9c1ff]">days</span>
            </p>
            <div className="min-w-64 flex-1">
              <h3 className="text-3xl leading-tight font-semibold sm:text-[2.4rem]">
                Two-week reward cycle
              </h3>
              <p className="mt-2 max-w-xl text-white/80">
                Your first request opens 14 days after you receive your performance account. Rewards
                are discretionary and program rules apply.
              </p>
            </div>
          </div>
        </div>
      </Wrap>
    </section>
  );
}

/* ---------------- About: headline over a tilted wall of live quotes ---------------- */

function WallTile({ a }: { a: Asset }) {
  const q = getQuote(useQuotes(), a.symbol);
  const up = changePct(q) >= 0;
  return (
    <div className="w-72 shrink-0 rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#172f7c,#0c1228)] p-5">
      <div className="flex items-center gap-3 text-lg font-semibold">
        <AssetIcon a={a} />
        {a.symbol}
      </div>
      <div className="mt-6 flex items-end justify-between">
        <span className="text-2xl font-semibold tabular-nums">{fmtPrice(a.symbol, q.price)}</span>
        <span className={`h-2.5 w-2.5 rounded-full ${up ? "bg-offer" : "bg-loss"}`} />
      </div>
    </div>
  );
}

export function StartAbout() {
  return (
    <section id="about" className="relative isolate scroll-mt-16 overflow-hidden py-28 md:py-44">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 flex flex-col justify-center gap-4 opacity-60 [transform:perspective(1100px)_rotateX(18deg)_rotateZ(-9deg)_scale(1.25)]"
      >
        {chipRows.map((row, r) => (
          <div
            key={r}
            className="marquee gap-4"
            style={{
              ["--marquee-duration" as string]: `${80 + r * 12}s`,
              animationDirection: r % 2 ? "reverse" : "normal",
            }}
          >
            {[...row, ...row, ...row, ...row].map((a, i) => (
              <WallTile key={i} a={a} />
            ))}
          </div>
        ))}
      </div>
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_55%_60%_at_50%_50%,rgba(8,9,15,0.94),rgba(8,9,15,0.45)),linear-gradient(to_bottom,var(--background),transparent_25%,transparent_75%,var(--background))]" />
      <Wrap className="text-center">
        <h2 className="text-6xl leading-[0.98] font-semibold sm:text-8xl lg:text-[8rem]">
          <span className="block bg-[linear-gradient(180deg,#fff,#7ea2ff)] bg-clip-text text-transparent">
            $200K
          </span>
          virtual capital
        </h2>
        <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-white/80">
          Traders develop skills on demo accounts in a simulated environment, for education and
          evaluation only. Program fees are service fees, not deposits or investments.
        </p>
        <a href="#challenges" className={`${btnWhite} mt-9`}>
          See account sizes
        </a>
      </Wrap>
    </section>
  );
}

/* ---------------- How it works ---------------- */

const STEP_MS = 5000;
/** Where the account sits on the path at each step, in viewBox units. */
const STOPS = [
  { x: 60, y: 340, label: "Evaluation" },
  { x: 250, y: 200, label: "Reward target" },
  { x: 440, y: 60, label: "Next stage" },
];

export function StartSteps() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => setStep((s) => (s + 1) % steps.length), STEP_MS);
    return () => clearTimeout(id);
  }, [step, auto]);

  return (
    <section id="how" className="scroll-mt-16 py-20 md:py-28">
      <Wrap className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div
          className={`${card} order-2 bg-[radial-gradient(ellipse_80%_80%_at_80%_10%,#17368f,#0b0f20_70%)] p-3 sm:p-6 lg:order-1`}
          aria-hidden
        >
          <svg viewBox="0 0 520 420" className="w-full">
            <path
              d="M60 340 H130 Q155 340 155 315 V225 Q155 200 180 200 H320 Q345 200 345 175 V85 Q345 60 370 60 H440"
              fill="none"
              stroke="#ffffff22"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M60 340 H130 Q155 340 155 315 V225 Q155 200 180 200 H320 Q345 200 345 175 V85 Q345 60 370 60 H440"
              fill="none"
              stroke="#5b8bff"
              strokeWidth="6"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100 200"
              strokeDashoffset={[99, 50, 0][step]}
              className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
            />
            {STOPS.map((s, i) => (
              <g
                key={s.label}
                className="transition-opacity duration-500"
                opacity={i <= step ? 1 : 0.55}
              >
                {i === step && <circle cx={s.x} cy={s.y} r="30" fill="#5b8bff" opacity="0.25" />}
                <circle
                  cx={s.x}
                  cy={s.y}
                  r="17"
                  fill={i <= step ? "#fff" : "#1a2347"}
                  stroke="#5b8bff"
                  strokeWidth="4"
                />
                <text
                  x={s.x}
                  y={s.y + 56}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize="20"
                  fontWeight="600"
                >
                  {s.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="order-1 lg:order-2">
          <h2 className={h2}>How it works</h2>
          <ol className="mt-8">
            {steps.map((s, i) => (
              <li key={s.t} className="relative border-b border-white/10">
                <button
                  onClick={() => {
                    setStep(i);
                    setAuto(false);
                  }}
                  aria-expanded={i === step}
                  className={`w-full py-5 text-left text-2xl font-semibold transition ${i === step ? "" : "text-white/60 hover:text-white"}`}
                >
                  {s.t}
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ${i === step ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <p className="overflow-hidden text-lg text-white/75">
                    <span className="block pb-6">{s.d}</span>
                  </p>
                </div>
                {i === step && (
                  <span
                    className={`absolute -bottom-px left-0 h-0.5 bg-[#5b8bff] ${auto ? "animate-step" : "w-full"}`}
                  />
                )}
              </li>
            ))}
          </ol>
          <a href="#challenges" className={`${btnWhite} mt-9`}>
            Start evaluation
          </a>
        </div>
      </Wrap>
    </section>
  );
}

/* ---------------- Markets ---------------- */

const BOARD: { title: string; text: string; classes: AssetClass[]; span: string }[] = [
  {
    title: "Forex",
    text: "Major currency pairs with leverage up to 1:100.",
    classes: ["Forex"],
    span: "lg:col-span-7",
  },
  {
    title: "Crypto",
    text: "Bitcoin, Ethereum and more against the dollar.",
    classes: ["Crypto"],
    span: "lg:col-span-5",
  },
  {
    title: "Metals, indices and energy",
    text: "Gold, US indices and crude oil.",
    classes: ["Metals", "Indices", "Energy"],
    span: "lg:col-span-12",
  },
];

function MarketRow({ a }: { a: Asset }) {
  const q = getQuote(useQuotes(), a.symbol);
  const c = changePct(q);
  return (
    <li className="flex items-center gap-3 border-t border-white/[0.07] px-4 py-3 tabular-nums first:border-0 sm:px-5">
      <AssetIcon a={a} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{a.symbol}</span>
        <span className="block truncate text-sm text-white/60">Spread {a.spread}</span>
      </span>
      <span className="max-sm:hidden">
        <Spark price={q.price} up={c >= 0} />
      </span>
      <span className="w-24 text-right">
        <span className="block font-semibold">{fmtPrice(a.symbol, q.price)}</span>
        <span className={`block text-sm ${c >= 0 ? "text-offer" : "text-loss"}`}>
          {`${c >= 0 ? "+" : ""}${c.toFixed(2)}%`}
        </span>
      </span>
    </li>
  );
}

export function StartMarkets() {
  return (
    <section id="markets" className="scroll-mt-16 py-20 md:py-28">
      <Wrap>
        <h2 className={`${h2} text-center`}>Practice on global markets</h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-12">
          {BOARD.map((g) => {
            const wide = g.span === "lg:col-span-12";
            return (
              <div key={g.title} className={`${card} flex flex-col p-5 sm:p-7 ${g.span}`}>
                <h3 className={h3}>{g.title}</h3>
                <p className={body}>{g.text}</p>
                <ul
                  className={`mt-6 rounded-2xl border border-white/10 bg-[#0d1226] ${wide ? "lg:grid lg:grid-cols-2 lg:[&>li:nth-child(2)]:border-t-0" : ""}`}
                >
                  {assets
                    .filter((a) => g.classes.includes(a.cls))
                    .map((a) => (
                      <MarketRow key={a.symbol} a={a} />
                    ))}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-5 text-center text-sm text-white/60">
          Crypto and gold follow a public price stream when available. Other prices are simulated
          and for illustration only.
        </p>
      </Wrap>
    </section>
  );
}

/* ---------------- FAQ ---------------- */

export function StartFaq() {
  const half = Math.ceil(faqs.length / 2);
  return (
    <section id="faq" className="scroll-mt-16 py-20 md:py-28">
      <Wrap>
        <h2 className={`${h2} text-center`}>Frequently asked questions</h2>
        <div className="mt-12 grid items-start gap-3 lg:grid-cols-2">
          {[faqs.slice(0, half), faqs.slice(half)].map((col, c) => (
            <div key={c} className="grid gap-3">
              {col.map(([q, a]) => (
                <details key={q} className={`${card} group open:border-[#5b8bff]/50`}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold [&::-webkit-details-marker]:hidden">
                    {q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-white/60 transition group-open:rotate-180" />
                  </summary>
                  <p className="px-5 pb-5 leading-relaxed text-white/75">{a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

/* ---------------- Closing call to action + footer ---------------- */

export function StartCta() {
  return (
    <section className="relative isolate overflow-hidden">
      <img
        src="/start/cta.webp"
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-10 h-full w-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_50%_60%_at_50%_45%,rgba(5,6,14,0.8),transparent),linear-gradient(to_bottom,var(--background),transparent_30%,transparent_70%,var(--background))]" />
      <Wrap className="py-36 text-center md:py-52">
        <h2 className={`${h2} mx-auto max-w-3xl lg:!text-6xl`}>
          Ready to begin your trading evaluation?
        </h2>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a href="#challenges" className={`${btnWhite} min-h-14 sm:!px-10`}>
            Start evaluation
          </a>
          <a href="/contact" className={`${btnGlass} min-h-14`}>
            Contact support
          </a>
        </div>
      </Wrap>
    </section>
  );
}

export function StartFooter() {
  return (
    <footer className="border-t border-white/[0.07]">
      <Wrap className="py-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div className="max-lg:col-span-2">
            <Logo href="#top" />
            <div className="mt-5 flex items-center gap-2">
              <YouTubeButton />
            </div>
          </div>
          {footerCols.map(([title, links]) => (
            <div key={title}>
              <p className="font-semibold">{title}</p>
              <ul className="mt-4 space-y-3">
                {links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={localHref(l.href)}
                      {...external(l.href)}
                      className="text-[15px] text-white/65 transition hover:text-white"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 space-y-6 border-t border-white/[0.07] pt-10 text-xs leading-relaxed text-white/60">
          <LegalText />
        </div>
        <p className="mt-10 border-t border-white/[0.07] pt-6 text-sm text-white/60">
          © 2026 Bullish4ex. All rights reserved.
        </p>
      </Wrap>
    </footer>
  );
}
