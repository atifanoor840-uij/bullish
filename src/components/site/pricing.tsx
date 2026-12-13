import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Lock, Sparkles, UserRound, Target, Wallet, Gift } from "lucide-react";
import {
  sizes, planTypes, planMeta, getPlan, isPopularSize, type Objective, type PlanType,
} from "@/lib/site-data";
import { CtaButton, Reveal, SectionHead, fmt } from "./primitives";
import { PaymentIcons } from "./payment-icons";
import { propApi, type Coupon, type Offer, type PricingPlan } from "@/lib/propApi";
import { bogoBadge, bogoFor, isLive, isPublic, offerSummary } from "@/lib/offers";
import { price as fmtPrice, sizeLabel } from "@/lib/portal";
import { trackPixel } from "@/lib/metaPixel";

/** Static grid classes so the type selector fits however many types the CRM has active. */
const COLS = ["", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-2 lg:grid-cols-4"];

export const MODEL_OF: Record<PlanType, PricingPlan["model"]> = { "1-Step": "One Step", "2-Step": "Two Step", "Instant": "Instant", Flex: "Flex" };

/* ---------------- How it works ---------------- */

export const steps = [
  { icon: UserRound, t: "Pick a Plan", d: "Choose your program and account size." },
  { icon: Target, t: "Trade & Follow the Rules", d: "Practice on a demo account and stay within the risk limits." },
  { icon: Wallet, t: "Pass & Move Up", d: "Hit the target to unlock the next stage." },
];

/** Glowing "staircase" line used as side decoration. */
function StairLine({ className, flip = false }: { className: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 200 120" fill="none" aria-hidden className={`pointer-events-none absolute hidden md:block ${className}`} style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <defs>
        <linearGradient id={`stair-${flip ? "r" : "l"}`} x1="0" x2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--primary)" stopOpacity="0.7" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 8 H48 Q56 8 56 16 V40 Q56 48 64 48 H104 Q112 48 112 56 V80 Q112 88 120 88 H200" stroke={`url(#stair-${flip ? "r" : "l"})`} strokeWidth="1.5" style={{ filter: "drop-shadow(0 0 6px var(--primary))" }} />
    </svg>
  );
}

function StepCard({ step, i, side, on }: { step: (typeof steps)[number]; i: number; side: "left" | "right"; on: boolean }) {
  const Icon = step.icon;
  return (
    <motion.div
      initial={{ opacity: 0, x: side === "left" ? -40 : 40 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className={`relative rounded-2xl border p-6 transition-all duration-700 ${on ? "scale-100 border-primary/60 bg-gradient-to-b from-primary/[0.14] to-card shadow-[0_0_50px_-10px_color-mix(in_oklab,var(--primary)_55%,transparent)]" : "scale-[0.97] border-white/[0.08] bg-card/60 opacity-60"} ${side === "left" ? "md:text-right" : ""}`}
    >
      <span className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-700 ${on ? "bg-gold text-primary-foreground shadow-gold" : "bg-white/[0.06] text-muted-foreground"} ${side === "left" ? "md:ml-auto" : ""}`}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-4 text-[11px] font-semibold tracking-widest text-primary uppercase md:hidden">Step 0{i + 1}</p>
      <h3 className="mt-2 text-xl font-semibold md:mt-4">{step.t}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.d}</p>
    </motion.div>
  );
}

function StepNumber({ i, side, on, progress }: { i: number; side: "left" | "right"; on: boolean; progress: MotionValue<number> }) {
  // Numbers drift slightly against the scroll for a parallax feel.
  const y = useTransform(progress, [0, 1], [40 - i * 20, -40 - i * 20]);
  return (
    <motion.span
      style={{ y }}
      className={`hidden font-display text-8xl font-extralight tracking-tighter transition-opacity duration-700 md:block lg:text-9xl ${on ? "text-gold opacity-100" : "text-silver opacity-30"} ${side === "left" ? "text-right" : ""}`}
    >
      0{i + 1}
    </motion.span>
  );
}

export function HowItWorks() {
  const last = steps[steps.length - 1]!;
  const LastIcon = last.icon;
  const track = useRef<HTMLDivElement>(null);
  const dots = useRef<(HTMLElement | null)[]>([]);
  const [lineH, setLineH] = useState(0);
  const [reached, setReached] = useState(0);

  // The gold line fills as the timeline crosses the middle of the viewport.
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 60%", "end 60%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  /** Vertical centre of an element, measured from the top of the track. */
  const centre = (el: HTMLElement | null | undefined) => {
    if (!el || !track.current) return Infinity;
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2 - track.current.getBoundingClientRect().top;
  };

  // Line runs from the top of the track to the centre of the final step's icon.
  useEffect(() => {
    const measure = () => {
      const end = centre(dots.current[steps.length - 1]);
      if (Number.isFinite(end)) setLineH(end);
    };
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const tip = p * (track.current?.offsetHeight ?? 0);
    setReached(dots.current.filter((d) => centre(d) <= tip + 1).length);
  });

  return (
    <section id="how" className="relative overflow-hidden py-24 md:py-32">
      <div className="spotlight pointer-events-none absolute top-1/3 left-1/2 h-[500px] w-[700px] -translate-x-1/2 opacity-30" />
      <StairLine className="top-[30%] left-0 w-56 lg:w-72" />
      <StairLine className="top-[55%] right-0 w-56 lg:w-72" flip />

      <div className="relative mx-auto max-w-5xl px-5">
        <SectionHead
          label="How it works"
          title={<>3 Simple <span className="text-gold">Steps</span></>}
        />

        <div ref={track} className="relative">
          {/* Timeline: dim track + scroll-driven gold fill (centre on desktop, left on mobile) */}
          <div className="absolute top-0 left-5 w-0.5 rounded-full bg-white/[0.08] md:left-1/2 md:-translate-x-1/2" style={{ height: lineH }}>
            <motion.div
              className="absolute inset-0 origin-top bg-gradient-to-b from-primary/0 via-primary to-primary shadow-[0_0_14px_var(--primary)]"
              style={{ scaleY: fill }}
            />
          </div>

          <div className="space-y-10 md:space-y-20">
            {steps.slice(0, -1).map((s, i) => {
              const cardLeft = i % 2 === 1;
              const on = reached > i;
              return (
                <div key={s.t} className="relative grid items-center gap-6 pl-12 md:grid-cols-2 md:gap-16 md:pl-0">
                  <span
                    ref={(el) => { dots.current[i] = el; }}
                    className={`absolute top-8 left-5 h-3 w-3 -translate-x-1/2 rounded-full ring-4 ring-background transition-all duration-500 md:top-1/2 md:left-1/2 md:-translate-y-1/2 ${on ? "scale-125 bg-primary shadow-[0_0_16px_var(--primary)]" : "bg-white/20"}`}
                  />
                  {cardLeft ? (
                    <>
                      <StepCard step={s} i={i} side="left" on={on} />
                      <StepNumber i={i} side="right" on={on} progress={scrollYProgress} />
                    </>
                  ) : (
                    <>
                      <StepNumber i={i} side="left" on={on} progress={scrollYProgress} />
                      <StepCard step={s} i={i} side="right" on={on} />
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Final step, centred at the end of the timeline */}
          <Reveal className="relative mt-16 flex flex-col items-center text-center">
            <span
              ref={(el) => { dots.current[steps.length - 1] = el; }}
              className={`relative flex h-14 w-14 items-center justify-center rounded-full border transition-all duration-700 ${reached >= steps.length ? "scale-110 border-primary bg-gold text-primary-foreground shadow-[0_0_40px_-4px_var(--primary)]" : "border-white/15 bg-card text-muted-foreground"}`}
            >
              <LastIcon className="h-5 w-5" />
            </span>
            <p className="mt-5 text-[11px] font-semibold tracking-widest text-primary uppercase">Step 0{steps.length}</p>
            <h3 className={`mt-2 text-2xl font-semibold transition-colors duration-700 ${reached >= steps.length ? "text-gold" : "text-foreground/60"}`}>{last.t}</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{last.d}</p>
            <CtaButton className="mt-8">Start Evaluation</CtaButton>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pricing ---------------- */

/** URL slugs for the plan type, e.g. /pricing?type=2-step&size=100k */
export const TYPE_SLUG: Record<PlanType, string> = { "1-Step": "1-step", "2-Step": "2-step", Instant: "instant", Flex: "flex" };
export const typeFromSlug = (s: string | null) => planTypes.find((t) => TYPE_SLUG[t] === s?.toLowerCase());
export const sizeFromSlug = (s: string | null) => {
  const m = s?.toLowerCase().match(/^(\d+)(k?)$/);
  return m ? Number(m[1]) * (m[2] ? 1000 : 1) : undefined;
};

/** Updates query params in place (no navigation, no new history entry), keeping hash and other params. */
export function setUrlParams(params: Record<string, string>) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  window.history.replaceState(window.history.state, "", url);
}

export function Pricing() {
  const [type, setTypeState] = useState<PlanType>("Flex");
  const [size, setSizeState] = useState(100000);

  // Restore the selection from the URL (?type=2-step&size=100k).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = typeFromSlug(q.get("type"));
    const s = sizeFromSlug(q.get("size"));
    if (t) setTypeState(t);
    if (s) setSizeState(s);
  }, []);

  const setType = (t: PlanType) => {
    setTypeState(t);
    setUrlParams({ type: TYPE_SLUG[t] });
  };
  const setSize = (s: number) => {
    setSizeState(s);
    setUrlParams({ size: `${s / 1000}k` });
  };
  const [showPct, setShowPct] = useState(true);
  // Live catalog from the CRM; the static site-data is only a fallback when the API is unreachable.
  const [catalog, setCatalog] = useState<PricingPlan[] | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  useEffect(() => {
    propApi.catalog.pricingPlans().then((r) => {
      const active = r.plans.filter((p) => p.status === "active");
      if (active.length) setCatalog(active);
    }).catch(() => {});
    propApi.catalog.offers().then((r) => setOffers(r.offers.filter((o) => isLive(o) && isPublic(o)))).catch(() => {});
    propApi.catalog.coupons().then((r) => setCoupons(r.coupons ?? [])).catch(() => {});
  }, []);

  const activeCoupons = coupons.filter((c) => c.status === "active" && !c.isExpired);
  const appliedCoupon = useMemo(() => {
    if (typeof window !== "undefined") {
      const fromUrl = new URLSearchParams(window.location.search).get("coupon")?.trim().toUpperCase();
      if (fromUrl) {
        const match = activeCoupons.find((c) => c.code === fromUrl);
        if (match) return match;
      }
    }
    return [...activeCoupons].sort((a, b) => b.discountPercent - a.discountPercent)[0] ?? null;
  }, [activeCoupons]);

  const types = catalog ? planTypes.filter((t) => catalog.some((p) => p.model === MODEL_OF[t])) : planTypes;
  const activeType = types.includes(type) ? type : (types[0] ?? type);
  const typePlans = catalog ? catalog.filter((p) => p.model === MODEL_OF[activeType]).sort((a, b) => a.size - b.size) : [];
  const sizeList = catalog ? typePlans.map((p) => p.size) : sizes;
  const activeSize = sizeList.includes(size) ? size : (sizeList[0] ?? size);
  const live = typePlans.find((p) => p.size === activeSize);
  const plan = getPlan(activeType, activeSize);
  const rawFee = live ? live.price : plan.fee;
  // Coupons never apply to the Flex initial price.
  const discountPercent = appliedCoupon && MODEL_OF[activeType] !== "Flex" ? appliedCoupon.discountPercent : 0;
  const fee = discountPercent > 0 ? Math.round(rawFee * (1 - discountPercent / 100)) : rawFee;
  const checkoutHref = live
    ? `/dashboard/new-challenge?plan=${encodeURIComponent(live.id)}${appliedCoupon ? `&coupon=${encodeURIComponent(appliedCoupon.code)}` : ""}`
    : `/dashboard/new-challenge${appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon.code)}` : ""}`;
  const sizeOffer = (s: number) => bogoFor(offers, MODEL_OF[activeType], s)[0];
  const planOffer = sizeOffer(activeSize);
  const isPopular = isPopularSize(activeSize);

  const objectiveValue = (o: Objective) =>
    o.pct === undefined ? o.text : showPct ? `${o.pct}%` : fmt(Math.round((activeSize * o.pct) / 100));
  const save = rawFee - fee;

  return (
    <section id="challenges" className="relative py-24 md:py-32">
      <div className="spotlight pointer-events-none absolute top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 opacity-60" />
      <div className="relative mx-auto max-w-7xl px-5">
        <SectionHead align="left" label="Plans" title="Built For Your Success" />

        {/* Plan type selector */}
        <Reveal className="grid gap-4 sm:grid-cols-2">
          {types.map((t) => {
            const on = activeType === t;
            return (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`relative rounded-2xl border p-5 text-left transition ${on ? "border-primary bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-gold" : "border-white/[0.08] bg-white/[0.02] hover:border-white/20"}`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${on ? "border-primary-foreground bg-primary-foreground text-primary" : "border-white/25"}`}>
                  {on && <Check className="h-3 w-3" />}
                </span>
                {planMeta[t].badge && (
                  <span className="absolute top-5 right-5 rounded-full bg-loss px-2 py-0.5 text-[10px] font-bold text-white">{planMeta[t].badge}</span>
                )}
                <p className="mt-6 font-display text-lg font-semibold">{t}</p>
                <p className={`mt-0.5 text-sm ${on ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{planMeta[t].tagline}</p>
              </button>
            );
          })}
        </Reveal>

        {/* Sizes + objectives | price card */}
        <Reveal delay={0.05} className="glass mt-4 grid gap-6 p-4 md:p-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <div className="flex flex-wrap gap-x-2 gap-y-4 pt-2">
              {sizeList.map((s) => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  className={`relative rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${activeSize === s ? "border-primary bg-gold text-primary-foreground" : "border-white/[0.08] bg-white/[0.02] text-foreground/90 hover:border-white/20"}`}
                >
                  {isPopularSize(s) && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-loss px-1.5 py-px text-[8px] font-bold whitespace-nowrap text-white uppercase">Most popular</span>
                  )}
                  {sizeLabel(s)}
                  {sizeOffer(s) && <span className={`ml-1.5 rounded-full px-1.5 text-[9px] font-bold ${activeSize === s ? "bg-background/20 text-primary-foreground" : "bg-primary/20 text-primary"}`}>{bogoBadge(sizeOffer(s)!)}</span>}
                </button>
              ))}
            </div>

            <div className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="text-sm text-muted-foreground">Trading Objectives</p>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-medium">{planMeta[activeType].phases}</span>
                  <button onClick={() => setShowPct(!showPct)} className="flex items-center gap-2 text-xs text-foreground/90" aria-pressed={showPct}>
                    <span className={`relative h-5 w-9 rounded-full transition ${showPct ? "bg-primary" : "bg-white/15"}`}>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${showPct ? "left-[18px]" : "left-0.5"}`} />
                    </span>
                    Show Percentage
                  </button>
                </div>
              </div>
              {plan.objectives.map((o) => (
                <div key={o.label} className="grid grid-cols-2 border-t border-white/[0.06] px-4 py-3.5 text-sm">
                  <span className="text-foreground/80">{o.label}</span>
                  <motion.span key={activeType + activeSize + o.label + showPct} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-semibold">{objectiveValue(o)}</motion.span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col overflow-hidden rounded-2xl border border-primary/40 bg-white/[0.02]">
            <div className="bg-gradient-to-br from-primary to-primary/60 px-5 pt-4 pb-6 text-primary-foreground">
              <div className="flex items-start justify-between gap-2">
                {isPopular ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-background px-3 py-1 text-[11px] font-bold text-primary"><Sparkles className="h-3 w-3" /> Most popular</span>
                ) : <span />}
                {discountPercent > 0 && <span className="rounded-md bg-loss px-2 py-1 text-[11px] font-bold text-white">{discountPercent}% OFF</span>}
              </div>
              <p className="mt-4 text-xs font-semibold tracking-[0.2em] uppercase opacity-80">Virtual Capital</p>
              <motion.p key={activeSize} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="font-display text-5xl font-bold tracking-tight">
                {sizeLabel(activeSize)}
              </motion.p>
            </div>

            <div className="flex flex-1 flex-col px-4 pt-4 pb-5">
              <div className="rounded-2xl border border-white/[0.08] bg-background p-4 text-center">
                <div className="flex items-baseline justify-center gap-3">
                  {save > 0 && <span className="text-base text-muted-foreground line-through">{fmtPrice(rawFee)}</span>}
                  <motion.span key={fee} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="font-display text-4xl font-bold tracking-tight">{fmtPrice(fee)}</motion.span>
                </div>
                {save > 0 && <span className="mt-2 inline-block rounded-md bg-profit/15 px-2.5 py-1 text-xs font-semibold text-profit">Save {fmtPrice(save)}</span>}
              </div>

              {planOffer && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
                  <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span><span className="font-semibold text-primary">{planOffer.name}</span> — {offerSummary(planOffer)}</span>
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                {plan.features.map((x) => (
                  <div key={x} className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-profit/20"><Check className="h-2.5 w-2.5 text-profit" /></span>
                    {x}
                  </div>
                ))}
              </div>

              <div className="mt-auto pt-5">
                <CtaButton
                  href={`/signup?next=${encodeURIComponent(checkoutHref)}`}
                  onClick={() => {
                    trackPixel("InitiateCheckout", {
                      content_name: `${activeType} ${sizeLabel(activeSize)}`,
                      value: fee,
                      currency: "USD",
                    });
                  }}
                  className="w-full justify-between"
                >
                  Start Evaluation
                </CtaButton>
                <PaymentIcons className="mt-3" />
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <a href={`/login?next=${encodeURIComponent(checkoutHref)}`} className="font-semibold text-primary hover:underline">
                    Log in to order
                  </a>
                </p>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                  <Lock className="h-3 w-3" /> Secure checkout · Card, crypto & bank transfer
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
