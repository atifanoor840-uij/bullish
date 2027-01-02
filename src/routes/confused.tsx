import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, BarChart3, CreditCard, Headphones, Infinity as NoLimit, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Footer } from "@/components/site/bottom";
import { SimulatedNote, contentHead } from "@/components/site/content-page";
import { Navbar } from "@/components/site/top";
import { getPlan, planTypes, type PlanType } from "@/lib/site-data";

/** Plain-language "how does this work" page. Every rule here must match /rules and src/server/core.ts. */
export const Route = createFileRoute("/confused")({
  head: () =>
    contentHead({
      path: "/confused",
      title: "Confused? How Bullish4ex Works in 3 Simple Steps",
      description:
        "New to prop trading? See how Bullish4ex works in plain English: pick a challenge, pass it on a simulated account, then request rewards every 14 days.",
    }),
  component: ConfusedPage,
});

const link = "font-semibold text-primary hover:underline";

const steps = [
  {
    title: "Pass your challenge",
    points: [
      <>Buy a challenge and get a simulated MT4 or MT5 account</>,
      <>Reach the profit target without hitting a loss limit</>,
      <>There is no deadline. Just place at least one trade every 30 days</>,
      <>Want one stage only? Choose <a href="/1-step-challenge" className={link}>1-Step</a></>,
      <>Want no challenge at all? Choose <a href="/instant-account" className={link}>Instant</a></>,
    ],
  },
  {
    title: "Get your performance account",
    points: [
      <>This is the stage where you can earn rewards. It is still simulated</>,
      <>There is no profit target anymore. Just stay inside the limits</>,
      <>Complete 5 winning days. A winning day closes at least 0.5% in profit</>,
      <>A few extra rules start here. Read them in the <a href="/rules" className={link}>rulebook</a></>,
    ],
  },
  {
    title: "Request your reward",
    points: [
      <>First request after 14 days, then every 14 days</>,
      <>Verify your identity (KYC) before your first request</>,
      <>Keep 70% of the first reward, then 80%, 90% and up to 100%</>,
      <>You can request up to 6% of your starting balance each time</>,
      <><a href="/pay-after-pass" className={link}>Pay After Pass</a> is different: a fixed 85% share and no cap, but no single day may be more than 20% of your profit</>,
    ],
  },
];

const choices: { type: PlanType; name: string; when: string; how: string; href: string }[] = [
  { type: "2-Step", name: "2-Step", when: "I'm new, or I want a lower price", how: "Two stages with smaller targets: 6%, then 5%.", href: "/2-step-challenge" },
  { type: "1-Step", name: "1-Step", when: "I want to pass only once", how: "One stage with a single 9% target.", href: "/1-step-challenge" },
  { type: "Instant", name: "Instant", when: "I don't want a challenge", how: "Start at the performance stage. The daily loss limit is tighter: 3%.", href: "/instant-account" },
  { type: "Flex", name: "Pay After Pass", when: "I want to pay very little today", how: "Pay a small fee now and the rest only if you pass. 4% target.", href: "/pay-after-pass" },
];

const reasons = [
  { icon: CreditCard, text: "No monthly fees. Every price is shown before you pay" },
  { icon: RotateCcw, text: "1-Step and 2-Step fees are refunded with your first reward" },
  { icon: NoLimit, text: "No time limit to pass" },
  { icon: BarChart3, text: "Follow your targets and limits on your dashboard" },
  { icon: SlidersHorizontal, text: "Four programs, with accounts from $3K to $200K" },
  { icon: Headphones, text: "Support is there when you get stuck" },
];

const words = [
  ["Challenge", "A trading test on a simulated account. You show that you can make a profit and control your losses."],
  ["Profit target", "The profit you need to reach to pass a stage."],
  ["Daily drawdown", "The most you can lose in one day. Open losses count. It resets at 00:00 UTC."],
  ["Maximum drawdown", "The most you can lose overall. If you hit it, the account closes."],
  ["Winning day", "A day that closes at least 0.5% in profit. 1-Step and each 2-Step stage need 3 of them before you reach the target, or the account fails."],
  ["Reward", "Your share of the simulated profit, paid to you in real money when your request is approved."],
];

const SIZE = 10_000;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** One $10K account drawn as a line: where it fails, where it starts and where it passes. */
function Example() {
  const [type, setType] = useState<PlanType>("2-Step");
  const pct = (label: string) => getPlan(type, SIZE).objectives.find((o) => o.label.startsWith(label))?.pct ?? 0;
  const target = pct("Reward Target");
  const loss = pct("Max Drawdown");
  const daily = pct("Daily Drawdown");
  return (
    <div className="glass mt-8 p-5 sm:p-8">
      <div role="group" aria-label="Program" className="flex flex-wrap justify-center gap-2">
        {planTypes.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === type}
            onClick={() => setType(t)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${t === type ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            {t === "Flex" ? "Pay After Pass" : t}
          </button>
        ))}
      </div>

      <div className="mt-8 flex h-4 overflow-hidden rounded-full" aria-hidden>
        <div className="flex-1 bg-loss" />
        <div className="flex-1 border-l-4 border-background bg-profit" />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="font-semibold text-loss">Account closes</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums sm:text-2xl">{usd(SIZE * (1 - loss / 100))}</dd>
          <dd className="mt-1 text-muted-foreground">{loss}% below {type === "Flex" ? "your highest balance" : "the start"}</dd>
        </div>
        <div className="text-center">
          <dt className="font-semibold">You start</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums sm:text-2xl">{usd(SIZE)}</dd>
          <dd className="mt-1 text-muted-foreground">Max {usd((SIZE * daily) / 100)} loss per day</dd>
        </div>
        <div className="text-right">
          <dt className="font-semibold text-profit">{target ? "You pass" : "Profit target"}</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums sm:text-2xl">{target ? usd(SIZE * (1 + target / 100)) : "None"}</dd>
          <dd className="mt-1 text-muted-foreground">{target ? `${target}% profit` : "Rewards start at $100 profit"}</dd>
        </div>
      </dl>
      <p className="mt-6 min-h-12 text-center text-sm leading-relaxed text-muted-foreground">
        {type === "2-Step" && "This is stage 1. Stage 2 starts again at $10,000 with a 5% target ($10,500). Complete 3 winning days in each stage before you reach the target."}
        {type === "1-Step" && "One stage only. Complete 3 winning days before you reach the target."}
        {type === "Instant" && "There is nothing to pass. Complete 5 winning days before each reward request."}
        {type === "Flex" && "This limit moves up as your closed balance grows, and stops at $10,000. No winning days are needed to pass."}
      </p>
    </div>
  );
}

const h2 = "text-center font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl";

function ConfusedPage() {
  return (
    <div className="blue-theme et-page">
      <Navbar />
      <main className="et-rest et-static et-under-nav">
        <div className="page-panel">
          <div className="mx-auto max-w-5xl px-5">
            <header className="text-center">
              <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                Pass on a simulated account. Earn real rewards.
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
                Confused? That's normal. Here is how Bullish4ex works, in plain words.
              </p>
            </header>

            <section aria-labelledby="explain" className="mt-16">
              <h2 id="explain" className="font-display text-2xl font-bold tracking-tight">Let us explain.</h2>
              <ol className="mt-6 grid gap-10 md:grid-cols-3 md:gap-8">
                {steps.map((s, i) => (
                  <li key={s.title}>
                    <span className="rounded-md bg-muted px-2 py-1 text-xs font-bold text-foreground">Step {i + 1}</span>
                    <h3 className="mt-3 font-display text-lg font-bold text-primary">{s.title}</h3>
                    <ul className="mt-3 list-disc space-y-2.5 pl-4 text-base leading-relaxed text-muted-foreground marker:text-primary">
                      {s.points.map((p, j) => <li key={j}>{p}</li>)}
                    </ul>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-labelledby="choose" className="mt-20">
              <h2 id="choose" className={h2}>Which one is for me?</h2>
              <ul className="mt-8 divide-y divide-border border-y border-border">
                {choices.map((c) => (
                  <li key={c.type}>
                    <a href={c.href} className="group grid gap-1 py-5 sm:grid-cols-[1fr_1.3fr_auto] sm:items-center sm:gap-6">
                      <span className="text-base text-muted-foreground">“{c.when}”</span>
                      <span>
                        <span className="font-display text-lg font-bold group-hover:text-primary">{c.name}</span>
                        <span className="block text-sm leading-relaxed text-muted-foreground">{c.how}</span>
                      </span>
                      <ArrowRight className="hidden h-5 w-5 text-primary sm:block" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="visual" className="mt-20">
              <h2 id="visual" className={h2}>If you're more of a visual learner</h2>
              <p className="mt-3 text-center text-base text-muted-foreground">This is a $10,000 account. Pick a program to see its numbers.</p>
              <Example />
            </section>

            <section aria-labelledby="why" className="mx-auto mt-20 max-w-xl">
              <h2 id="why" className={h2}>Why traders like it here</h2>
              <ul className="mt-8 space-y-4">
                {reasons.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
                    <span className="text-base font-semibold">{text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="words" className="mt-20">
              <h2 id="words" className={h2}>Words you'll see a lot</h2>
              <dl className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2">
                {words.map(([w, meaning]) => (
                  <div key={w}>
                    <dt className="font-display text-lg font-semibold">{w}</dt>
                    <dd className="mt-1 text-base leading-relaxed text-muted-foreground">{meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="mt-20 text-center">
              <h2 className={h2}>Makes sense now?</h2>
              <a href="/pricing" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gold px-6 py-3.5 font-semibold text-primary-foreground transition hover:brightness-110">
                See programs and prices <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <p className="mt-5 text-base text-muted-foreground">
                Still confused? Read the <a href="/faq" className={link}>FAQ</a> or <a href="/contact" className={link}>ask support</a>.
              </p>
            </section>
            <SimulatedNote />
          </div>
        </div>
      </main>
      <div className="et-rest et-static">
        <Footer />
      </div>
    </div>
  );
}
