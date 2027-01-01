import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2, Lock, Target, UserRound, Wallet } from "lucide-react";
import { getPlan, planTypes, type PlanType } from "@/lib/site-data";
import { SectionHead, fmt } from "./primitives";
import { PaymentIcons } from "./payment-icons";
import { SUMMARY_ID, StickyBuyBar } from "@/components/sticky-buy-bar";
import {
  BundleGrid, DEFAULT_SIZE, PLAN_TYPE, PickerSection, ProgramTabs, Row, SizeGrid, TypeTabs, activeModel, discountFor, pickSize, plansOf,
  type Model, type Program,
} from "@/components/plan-picker";
import { computeCheckoutTotal, propApi, type Coupon, type Offer, type PricingPlan } from "@/lib/propApi";
import { bogoFor, comboFor, comboItems, comboPriceOf, isLive, isPublic } from "@/lib/offers";
import { price, sizeLabel } from "@/lib/portal";
import { bullishIdForPrice } from "@/lib/bullishCheckout";
import { flexFeeAfterPass } from "@/lib/flexFee";
import { useHideChatOffer } from "@/hooks/use-hide-chat-offer";

export const MODEL_OF: Record<PlanType, PricingPlan["model"]> = { "1-Step": "One Step", "2-Step": "Two Step", "Instant": "Instant", Flex: "Flex" };

/* ---------------- How it works ---------------- */

export const steps = [
  { icon: UserRound, t: "Pick a Plan", d: "Choose 1-Step, 2-Step, Instant or Pay After Pass, and an account size from $3K to $200K. The rules are shown before you pay." },
  { icon: Target, t: "Trade & Follow the Rules", d: "Your simulated account runs on MetaTrader 4 or 5. Stay inside the drawdown limits and reach your target. There is no deadline." },
  { icon: Wallet, t: "Pass & Move Up", d: "Meet your target and winning days to reach the performance stage. Rewards follow a 14-day cycle when the rules are met." },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead label="How it works" title="Three steps to start" />
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.t} className="glass p-6 md:p-8">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold text-primary-foreground"><Icon className="h-5 w-5" /></span>
                  <span aria-hidden className="font-display text-4xl font-bold text-white/15">{i + 1}</span>
                </div>
                <h3 className="mt-6 text-xl font-semibold">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
              </li>
            );
          })}
        </ol>
        <p className="mx-auto mt-6 max-w-4xl text-center text-sm leading-relaxed text-muted-foreground">
          Bullish4ex accounts are simulated accounts in a demo environment, provided for education and evaluation. Program fees are service fees, not deposits or investments, and rewards are never guaranteed. <a href="/rules" className="text-primary hover:underline">Read the full rules</a> before you buy.
        </p>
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

/** Window event that opens a program in the pricing section; `detail` is the Model. */
export const PICK_PLAN_EVENT = "bullish:pick-plan";

const buyPath = (query: Record<string, string>) =>
  encodeURIComponent(`/dashboard/new-challenge?${new URLSearchParams(query).toString()}`);
/** Sign-up link that continues to checkout with this plan (or combo) and coupon. */
export const signupHref = (query: Record<string, string>) => `/signup?next=${buyPath(query)}`;

type Catalog = { plans: PricingPlan[]; offers: Offer[]; coupon: Coupon | undefined };

/** `as`: "h1" where this section is the whole page. */
export function Pricing({ as }: { as?: "h1" }) {
  useHideChatOffer(80); // its promo card repeats our own offer and covers the buy buttons
  const [program, setProgram] = useState<Program>("standard");
  const [picked, setPicked] = useState<Model>("Two Step");
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [comboId, setComboId] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Restore the selection from the URL (?type=2-step&size=100k, or ?type=bundle).
    const q = new URLSearchParams(window.location.search);
    const t = typeFromSlug(q.get("type"));
    if (q.get("type") === "bundle") setProgram("bundle");
    else if (t === "Flex") setProgram("flex");
    else if (t) setPicked(MODEL_OF[t]);
    setSize(sizeFromSlug(q.get("size")) ?? DEFAULT_SIZE);

    // Prices come only from the live CRM catalog, so they always match checkout.
    Promise.all([
      propApi.catalog.pricingPlans(),
      propApi.catalog.offers().catch(() => ({ offers: [] as Offer[] })),
      propApi.catalog.coupons().catch(() => ({ coupons: [] as Coupon[] })),
    ]).then(([p, o, c]) => {
      const live = c.coupons.filter((x) => x.status === "active" && !x.isExpired).sort((a, b) => b.discountPercent - a.discountPercent);
      const code = q.get("coupon")?.trim().toUpperCase();
      setCatalog({
        plans: p.plans.filter((x) => x.status === "active"),
        offers: o.offers.filter((x) => isLive(x) && isPublic(x)),
        coupon: live.find((x) => x.code === code) ?? live[0],
      });
    }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    const pick = (e: Event) => {
      const m = (e as CustomEvent<Model>).detail;
      setProgram(m === "Flex" ? "flex" : "standard");
      if (m !== "Flex") setPicked(m);
      setUrlParams({ type: TYPE_SLUG[PLAN_TYPE[m]] });
    };
    window.addEventListener(PICK_PLAN_EVENT, pick);
    return () => window.removeEventListener(PICK_PLAN_EVENT, pick);
  }, []);

  const plans = useMemo(() => catalog?.plans ?? [], [catalog]);
  const combos = useMemo(() => comboFor(catalog?.offers ?? []), [catalog]);
  const model = activeModel(plans, program, picked);
  const sizes = useMemo(() => plansOf(plans, model), [plans, model]);
  const combo = program === "bundle" ? (combos.find((o) => o.id === comboId) ?? combos[0]) : undefined;
  const plan = program === "bundle" ? undefined : pickSize(sizes, size);

  const coupon = catalog?.coupon;
  // Same formula as checkout, so the price never goes up after sign-up.
  const totalOf = (p: PricingPlan) => computeCheckoutTotal({ catalogPrice: p.price, discountPercent: discountFor(p, coupon?.discountPercent) });
  const total = combo ? comboPriceOf(combo) : plan ? totalOf(plan) : 0;
  // Same rule as checkout: card only when it can charge exactly this total.
  const cardAvailable = !!bullishIdForPrice(total);
  const bogo = plan && bogoFor(catalog?.offers ?? [], plan.model, plan.size)[0];
  const title = combo ? combo.name : plan ? `${plan.model === "Flex" ? "Pay After Pass" : PLAN_TYPE[plan.model]} · ${sizeLabel(plan.size)}` : "";
  const query: Record<string, string> = combo
    ? { combo: combo.id }
    : { ...(plan ? { plan: plan.id } : {}), ...(coupon ? { coupon: coupon.code } : {}) };

  const changeProgram = (p: Program) => {
    setProgram(p);
    setUrlParams({ type: p === "standard" ? TYPE_SLUG[PLAN_TYPE[activeModel(plans, p, picked)]] : p });
  };

  return (
    <section id="challenges" className="relative scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead as={as} label="Plans" title="Choose your challenge" sub="Pick a program and a size. The rules and the price are right here." />

        {!catalog ? (
          <div className="glass flex min-h-[40rem] items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
            {failed
              ? <p>Prices could not be loaded. Please refresh the page or <a href="/contact" className="text-primary hover:underline">contact us</a>.</p>
              : <><Loader2 className="h-5 w-5 animate-spin text-primary" />Loading prices…</>}
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
            <div className="glass space-y-7 p-4 sm:p-6">
              <PickerSection title="Evaluation program">
                <ProgramTabs value={program} onChange={changeProgram} plans={plans} combos={combos} />
              </PickerSection>
              {program === "standard" && (
                <PickerSection title="Evaluation type">
                  <TypeTabs value={model} onChange={(m) => { setPicked(m); setUrlParams({ type: TYPE_SLUG[PLAN_TYPE[m]] }); }} plans={plans} />
                </PickerSection>
              )}
              {program === "bundle" ? (
                <PickerSection title="Choose your bundle">
                  <BundleGrid combos={combos} selected={combo} onSelect={setComboId} plans={plans} discountPercent={coupon?.discountPercent ?? 0} />
                </PickerSection>
              ) : (
                <PickerSection title="Account size">
                  <SizeGrid sizes={sizes} selected={plan} onSelect={(n) => { setSize(n); setUrlParams({ size: `${n / 1000}k` }); }} offers={catalog.offers} totalOf={totalOf} fullOf={(p) => p.price} />
                </PickerSection>
              )}
              {plan && (
                <PickerSection title="Account rules">
                  <div className="grid gap-x-8 gap-y-2.5 rounded-xl border border-white/10 bg-background p-4 sm:grid-cols-2">
                    {getPlan(PLAN_TYPE[plan.model], plan.size).objectives.map((o) => (
                      <Row key={o.label} label={o.label} value={o.pct === undefined ? o.text : `${o.pct}% · ${fmt((plan.size * o.pct) / 100)}`} />
                    ))}
                  </div>
                </PickerSection>
              )}
            </div>

            {(combo || plan) && (
              <div id={SUMMARY_ID} className="scroll-mt-28 rounded-xl border border-border bg-card space-y-5 p-5 lg:sticky lg:top-32">
                <p className="font-display text-xl font-semibold">{title}</p>
                <div className="space-y-2.5">
                  {combo && comboItems(combo).map((i, n) => <Row key={n} label={`Account ${n + 1}`} value={`${sizeLabel(i.size)} ${i.model}`} />)}
                  {plan && coupon && discountFor(plan, coupon.discountPercent) > 0 && <Row label={`Code ${coupon.code}`} value={`-${coupon.discountPercent}%`} cls="text-profit" />}
                  {plan && bogo && <Row label="Free with this order" value={`${bogo.freeQuantity || 1} × ${sizeLabel(plan.size)} account`} cls="text-profit" />}
                  {plan?.model === "Flex" && <Row label="Pay later, only if you pass" value={price(flexFeeAfterPass(plan))} />}
                </div>
                <div className="border-t border-white/[0.08] pt-5 text-center">
                  <p className="text-sm text-muted-foreground">{plan?.model === "Flex" ? "Pay today" : "Total"}</p>
                  <p className="mt-1 flex items-baseline justify-center gap-2">
                    {plan && plan.price - total > 1 && <span className="text-muted-foreground line-through">{price(plan.price)}</span>}
                    <span className="font-display text-5xl font-bold tabular-nums">{price(total)}</span>
                  </p>
                  {plan && plan.model !== "Flex" && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      One-time fee{plan.model !== "Instant" && ", refunded with your first payout"}
                    </p>
                  )}
                </div>
                <a href={signupHref(query)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gold py-3.5 font-semibold text-primary-foreground shadow-gold transition hover:brightness-110">
                  Start for {price(total)}<ArrowRight className="h-4 w-4" />
                </a>
                <p className="text-center text-sm text-muted-foreground">
                  Already have an account? <a href={`/login?next=${buyPath(query)}`} className="font-semibold text-primary hover:underline">Sign in</a>
                </p>
                <PaymentIcons card={cardAvailable} />
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5" />{cardAvailable ? "Secure checkout by card or crypto" : "Secure checkout by crypto"}</p>
              </div>
            )}
          </div>
        )}
      </div>
      {catalog && (combo || plan) && (
        <StickyBuyBar title={title} total={price(total)} buttonCls="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-primary-foreground" />
      )}
    </section>
  );
}
