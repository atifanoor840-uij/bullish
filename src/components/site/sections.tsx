import { useState } from "react";
import { ArrowRight, BookOpen, Check, Mail, MessageCircle, Minus } from "lucide-react";
import { compareTypes, planTypes, scaling, type PlanType } from "@/lib/site-data";
import { CtaButton, Reveal, SectionHead, fmt } from "./primitives";

const TYPE_NAME: Record<PlanType, string> = { "1-Step": "1-Step", "2-Step": "2-Step", Instant: "Instant", Flex: "Pay After Pass" };

/* ---------------- Dashboard features (bento) ---------------- */

function Meter({ label, value, pct }: { label: string; value: string; pct: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Tile({ title, text, className = "", children }: { title: string; text: string; className?: string; children: React.ReactNode }) {
  return (
    <Reveal className={`glass flex flex-col p-6 md:p-8 ${className}`}>
      <h3 className="text-xl font-semibold md:text-2xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{text}</p>
      <div aria-hidden className="mt-auto pt-8">
        <div className="rounded-xl border border-white/10 bg-background p-5">{children}</div>
      </div>
    </Reveal>
  );
}

export function DashboardFeatures() {
  return (
    <section id="features" className="relative py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead label="Your dashboard" title="Know where you stand on every trade" sub="Your targets, limits and payout requirements in one place. Figures below are examples." />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <Tile className="lg:col-span-3" title="Rule tracker" text="See how much of your daily and overall loss limit is used, and how far the target is.">
            <div className="space-y-5">
              <Meter label="Daily loss used" value="$640 of $2,000" pct={32} />
              <Meter label="Overall loss used" value="$540 of $3,000" pct={18} />
              <Meter label="Profit target" value="$1,920 of $3,000" pct={64} />
            </div>
          </Tile>
          <Tile className="lg:col-span-2" title="Equity curve" text="Follow your account balance from the first trade.">
            <p className="font-display text-2xl font-semibold tabular-nums">$51,920</p>
            <svg viewBox="0 0 300 90" className="mt-3 h-24 w-full" preserveAspectRatio="none">
              <path d="M0 76 L40 68 L75 72 L115 52 L150 57 L190 36 L225 42 L262 22 L300 12 V90 H0Z" fill="var(--primary)" opacity="0.16" />
              <path d="M0 76 L40 68 L75 72 L115 52 L150 57 L190 36 L225 42 L262 22 L300 12" fill="none" stroke="var(--primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
          </Tile>
          <Tile className="lg:col-span-2" title="Winning days" text="Each day closed at +0.5% or more counts. You need 3 to pass a 1-Step or 2-Step phase.">
            <div className="grid grid-cols-5 gap-2">
              {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => {
                const won = i === 0 || i === 1 || i === 3;
                return (
                  <div key={d} className={`flex flex-col items-center gap-2 rounded-lg py-3 text-xs ${won ? "bg-primary/20 text-foreground" : "bg-white/[0.04] text-muted-foreground"}`}>
                    {won ? <Check className="h-4 w-4 text-primary" /> : <Minus className="h-4 w-4" />}{d}
                  </div>
                );
              })}
            </div>
          </Tile>
          <Tile className="lg:col-span-3" title="Payout checklist" text="The dashboard runs the same checks as our payout system, so you know before you request.">
            <ul className="grid gap-3 text-sm sm:grid-cols-2">
              {["14 days since funded", "5 winning days", "No rule violations", "All positions closed", "Identity verified", "Minimum profit reached"].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-profit/15 text-profit"><Check className="h-3 w-3" /></span>{t}
                </li>
              ))}
            </ul>
          </Tile>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Payout split ---------------- */

const SPLITS = [
  { n: "1st payout", pct: 70 },
  { n: "2nd payout", pct: 80 },
  { n: "3rd payout", pct: 90 },
  { n: "4th onwards", pct: 100 },
];
const EXAMPLE_PROFIT = 3000; // 6% cap on a $50K account

export function Rewards() {
  const [active, setActive] = useState(3);
  const cur = SPLITS[active]!;
  return (
    <section id="rewards" className="relative scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-2 lg:items-center lg:gap-16">
        <Reveal>
          <h2 className="text-silver text-4xl leading-[1.08] font-semibold tracking-tight md:text-5xl">Your share grows with every payout</h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
            Start at 70% and reach 100% from your fourth payout on 1-Step, 2-Step and Instant. Pay After Pass has a fixed 85% split, or 90% with the add-on.
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6">
            {[
              ["14 days", "Payout cycle"],
              ["6% of balance", "Maximum per cycle, no cap on Pay After Pass"],
              ["100% fee refund", "With your first payout on 1-Step and 2-Step"],
              ["USDT or bank", "Payout methods"],
            ].map(([v, l]) => (
              <div key={l} className="border-t border-white/10 pt-4">
                <dd className="font-display text-xl font-semibold">{v}</dd>
                <dt className="mt-1 text-sm text-muted-foreground">{l}</dt>
              </div>
            ))}
          </dl>
        </Reveal>

        <Reveal delay={0.1} className="glass p-5 md:p-8">
          <div className="flex h-56 items-end gap-3" role="group" aria-label="Choose a payout to see your share">
            {SPLITS.map((s, i) => (
              <button key={s.n} type="button" aria-pressed={i === active} onClick={() => setActive(i)} className="group flex h-full flex-1 flex-col justify-end gap-2">
                <span className={`font-display text-lg font-semibold tabular-nums md:text-2xl ${i === active ? "" : "text-muted-foreground"}`}>{s.pct}%</span>
                <span className={`w-full rounded-lg transition-colors ${i === active ? "bg-gold" : "bg-white/[0.08] group-hover:bg-white/[0.14]"}`} style={{ height: `${s.pct * 0.72}%` }} />
                <span className="text-xs text-muted-foreground">{s.n}</span>
              </button>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-white/10 pt-5">
            <div>
              <p className="text-sm text-muted-foreground">Example: {fmt(EXAMPLE_PROFIT)} withdrawn on a $50K account</p>
              <p className="mt-1 text-sm">You receive</p>
            </div>
            <p aria-live="polite" className="font-display text-4xl font-semibold tabular-nums">{fmt((EXAMPLE_PROFIT * cur.pct) / 100)}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Scaling ---------------- */

export function ScalingPlan() {
  return (
    <section id="scaling" className="relative py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead label="Scaling plan" title="Grow your account by 25%" sub="After every 4 payouts with no rule violations, we add 25% of your original size. Available on 1-Step, 2-Step and Instant." />
        <Reveal>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:items-end">
            {scaling.map((s, i) => (
              <li key={s.size} className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/10 p-5 sm:flex-col sm:min-h-(--step) sm:items-start sm:justify-between" style={{ ["--step" as string]: `${100 + i * 30}px` }}>
                <span className="font-display text-2xl font-semibold md:text-3xl">{s.size}</span>
                <span className="text-sm text-muted-foreground">{i === 0 ? "Start" : `${i * 4} payouts`}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">Example for a $100K account.</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Program comparison ---------------- */

export function ComparePrograms() {
  return (
    <section id="compare" className="relative scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead label="Compare programs" title="Which challenge fits you?" />
        <Reveal className="glass overflow-hidden">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Program comparison">
            <table className="w-full min-w-[820px] table-fixed text-left text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="sticky left-0 z-10 w-36 bg-card px-4 py-5 font-medium text-muted-foreground md:w-56 md:px-6">Rule</th>
                  {planTypes.map((t) => <th key={t} className="px-4 py-5 font-display text-base font-semibold">{TYPE_NAME[t]}</th>)}
                </tr>
              </thead>
              <tbody>
                {compareTypes.map((r) => (
                  <tr key={r.label} className="border-b border-white/[0.06] last:border-0">
                    <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-4 font-normal text-muted-foreground md:px-6">{r.label}</th>
                    {planTypes.map((t) => {
                      const v = r.values[t];
                      return (
                        <td key={t} className="px-4 py-4">
                          {typeof v === "string" ? v : v ? <><Check className="h-4 w-4 text-profit" /><span className="sr-only">Yes</span></> : <><Minus className="h-4 w-4 text-muted-foreground" /><span className="sr-only">No</span></>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
        <Reveal className="mt-8 flex justify-center"><CtaButton href="#challenges">Choose your challenge</CtaButton></Reveal>
      </div>
    </section>
  );
}

/* ---------------- Support ---------------- */

export function SupportSection() {
  const items = [
    { icon: MessageCircle, t: "Live chat", d: "Open the chat button at the bottom right of any page.", a: "Contact us", href: "/contact" },
    { icon: Mail, t: "Email", d: "Send us your order or account number and your question.", a: "support@bullish4ex.com", href: "mailto:support@bullish4ex.com" },
    { icon: BookOpen, t: "Help center", d: "Rules, drawdown and payouts explained in full.", a: "Read the rules", href: "https://help.bullish4ex.site/" },
  ];
  return (
    <section id="support" className="relative py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <Reveal>
          <h2 className="text-silver text-4xl leading-[1.08] font-semibold tracking-tight md:text-5xl">Questions before you start?</h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">Ask us about programs, payments or rules.</p>
        </Reveal>
        <Reveal delay={0.1} className="glass divide-y divide-white/[0.08]">
          {items.map(({ icon: Icon, t, d, a, href }) => (
            <a key={t} href={href} className="group flex flex-wrap items-center gap-x-5 gap-y-3 p-6 transition hover:bg-white/[0.03]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-primary-foreground"><Icon className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1 basis-40">
                <span className="block font-display text-lg font-semibold">{t}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{d}</span>
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold">{a}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
            </a>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
