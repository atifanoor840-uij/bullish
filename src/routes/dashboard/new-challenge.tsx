import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef as useReactRef, useState, type ReactNode } from "react";
import { Check, Tag, ShieldCheck, Gift, Sparkles, ShoppingBag, Rocket, ArrowRight, Lock, Bitcoin, CreditCard } from "lucide-react";
import { Button, Card, EmptyState, ErrorNote, Field, Loading, Note, PageHeader, cx, inputCls, useApi } from "@/components/portal/ui";
import { PayOrder } from "@/components/portal/Checkout";
import { ApiError, computeCheckoutTotal, propApi, type Order, type PricingPlan } from "@/lib/propApi";
import { money, num, price, sizeLabel } from "@/lib/portal";
import { isPopularSize } from "@/lib/site-data";
import { bogoBadge, bogoFor, comboFor, comboItems, comboPriceOf, isLive, isPublic } from "@/lib/offers";
import { trackPixel } from "@/lib/metaPixel";
import { APPLY_COUPON_EVENT } from "@/components/portal/OffersTicker";
import { bullishIdForPrice } from "@/lib/bullishCheckout";
import { cryptoDiscountFor } from "@/lib/cryptoDiscount";

export const Route = createFileRoute("/dashboard/new-challenge")({
  head: () => ({
    meta: [
      { title: "Buy Trading Challenge — Bullish4ex Prop Firm Evaluation" },
      {
        name: "description",
        content: "Select your simulated trading challenge, choose your account size and platform, and begin your prop firm evaluation with Bullish4ex.",
      },
    ],
  }),
  component: NewChallenge,
});

const MODELS: PricingPlan["model"][] = ["One Step", "Two Step", "Instant", "Flex"];
const DEFAULT_REAL_PRICE: Record<number, number> = {
  3000: 35,
  5000: 49,
  10000: 89,
  25000: 179,
  50000: 299,
  100000: 529,
  200000: 999,
};
const PLATFORMS = ["MT5", "MT4"] as const;
const PLATFORM_META: Record<(typeof PLATFORMS)[number], { name: string; logo: string; from: string }> = {
  MT5: { name: "MetaTrader 5", logo: "/platforms/mt5.png", from: "from-emerald-400 to-sky-500" },
  MT4: { name: "MetaTrader 4", logo: "/platforms/mt4.png", from: "from-sky-400 to-blue-600" },
};

// Green check shown on the top-right corner of a selected card.
const Tick = () => (
  <span className="absolute -top-2 -right-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-profit text-white"><Check className="h-3.5 w-3.5" /></span>
);

// Real platform logo from /public/platforms; falls back to a coloured badge if the file is missing.
function PlatformLogo({ p }: { p: (typeof PLATFORMS)[number] }) {
  const [failed, setFailed] = useState(false);
  const meta = PLATFORM_META[p];
  if (failed) {
    return <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-sm font-extrabold text-white", meta.from)}>{p.slice(2)}</span>;
  }
  return <img src={meta.logo} alt={meta.name} width={44} height={44} onError={() => setFailed(true)} className="h-11 w-11 shrink-0 rounded-md object-contain" />;
}
const FLEX_ACTIVATION_DISCOUNT = 5;

// Live countdown to a real expiry date (coupon / offer `expiresAt`). Returns null once expired.
function useCountdown(expiresAt?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, soon: ms < 24 * 3600 * 1000 };
}

const MODEL_META: Record<PricingPlan["model"], { sub: string; badge?: string }> = {
  "One Step": { sub: "Single-phase evaluation" },
  "Two Step": { sub: "Two-phase evaluation" },
  Instant: { sub: "Funded from day one" },
  Flex: { sub: "Start small", badge: "NEW" },
};

// Purple promo strip with a live hh:mm:ss countdown (matches the offer bar on the landing page).
function PromoBar({ discount, offer, expiresAt }: { discount?: number | undefined; offer?: string | undefined; expiresAt?: string | undefined }) {
  const c = useCountdown(expiresAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  const boxes = c ? [...(c.d > 0 ? [c.d] : []), c.h, c.m, c.s] : [];
  return (
    <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-4 gap-y-3 rounded-md border border-indigo-400/30 bg-gradient-to-r from-indigo-700/70 via-indigo-600/60 to-violet-600/60 px-5 py-4 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.6)]">
      {!!discount && (
        <span className="flex items-center gap-2 font-display text-base font-bold">
          <Rocket className="h-4 w-4 text-pink-300" />Up to {discount}% OFF
        </span>
      )}
      {offer && (
        <span className="flex items-center gap-2 font-display text-base font-bold">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-indigo-600"><Gift className="h-3 w-3" /></span>
          {offer}
        </span>
      )}
      {boxes.length > 0 && (
        <span className="flex items-center gap-1">
          {boxes.map((v, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <span className="text-xs text-white/60">:</span>}
              <span className="flex h-10 min-w-[2.4rem] items-center justify-center rounded-md border border-white/25 bg-white/10 font-display text-lg font-bold italic tabular-nums">{pad(v)}</span>
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

function NewChallenge() {
  const { data, error, loading, reload } = useApi(async () => {
    const [plans, coupons, aff, offers] = await Promise.all([
      propApi.catalog.pricingPlans(),
      propApi.catalog.coupons().catch(() => ({ coupons: [] })),
      propApi.affiliate.get().catch(() => null),
      propApi.catalog.offers().catch(() => ({ offers: [] })),
    ]);
    const referrals: { status: string; commissionAmount: number }[] = aff?.referrals ?? [];
    return {
      plans: plans.plans.filter((p) => p.status === "active"),
      coupons: coupons.coupons,
      offers: offers.offers.filter((o) => isLive(o) && isPublic(o)),
      referralBalance: referrals.filter((r) => r.status === "approved").reduce((s, r) => s + num(r.commissionAmount), 0),
    };
  });

  const [model, setModel] = useState<PricingPlan["model"]>("Two Step");
  const [size, setSize] = useState(50000);
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("MT5");
  // Crypto goes through our gateway; Card goes through the Bullish hosted checkout.
  const [method, setMethod] = useState<"Crypto" | "Card">("Crypto");
  const [weekend, setWeekend] = useState(false);
  const [code, setCode] = useState("");
  const [useRef, setUseRef] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Coupon clicked in the dashboard offers ticker while already on this page.
  useEffect(() => {
    const onApply = (e: Event) => { const c = (e as CustomEvent<string>).detail; if (c) { setCode(c); setErr(""); } };
    window.addEventListener(APPLY_COUPON_EVENT, onApply);
    return () => window.removeEventListener(APPLY_COUPON_EVENT, onApply);
  }, []);
  const [order, setOrder] = useState<Order | null>(null);
  const [selectedComboId, setSelectedComboId] = useState<string | null>(null);
  const didInitSelection = useReactRef(false);
  const [agree, setAgree] = useState(false);

  // Only models and sizes that exist (and are active) in the CRM catalog.
  const models = MODELS.filter((m) => data?.plans.some((p) => p.model === m));
  const activeModel = models.includes(model) ? model : (models[0] ?? model);
  const sizes = useMemo(() => (data?.plans ?? []).filter((p) => p.model === activeModel).sort((a, b) => a.size - b.size), [data, activeModel]);

  // Deep link (?plan=<planId>&coupon=<couponCode> or ?combo=<offerId>); otherwise auto-select active combo on arrival/signup.
  useEffect(() => {
    trackPixel("PageView");
    if (!data) return;
    const params = new URLSearchParams(window.location.search);

    if (!didInitSelection.current) {
      didInitSelection.current = true;
      const id = params.get("plan");
      const p = data.plans.find((x) => x.id === id);
      const combos = comboFor(data.offers);
      const comboParam = params.get("combo")?.trim();

      if (comboParam && combos.length) {
        const match = combos.find((o) => o.id === comboParam) ?? (comboParam === "1" || comboParam === "true" ? combos[0] : undefined);
        if (match) setSelectedComboId(match.id);
      } else if (p) {
        setModel(p.model);
        setSize(p.size);
        setSelectedComboId(null);
      } else if (combos.length > 0) {
        setSelectedComboId(combos[0]!.id);
      }
    }

    // Auto-apply coupon from URL or find best active promo coupon
    if (data.coupons && !code) {
      const urlCoupon = params.get("coupon")?.trim().toUpperCase();
      const validUrlCoupon = urlCoupon
        ? data.coupons.find((c) => c.code === urlCoupon && c.status === "active" && !c.isExpired)
        : null;
      if (validUrlCoupon) {
        setCode(validUrlCoupon.code);
      } else {
        const bestActive = [...data.coupons]
          .filter((c) => c.status === "active" && !c.isExpired)
          .sort((a, b) => b.discountPercent - a.discountPercent)[0];
        if (bestActive) {
          setCode(bestActive.code);
        }
      }
    }
  }, [data]);

  const comboOffers = useMemo(() => comboFor(data?.offers ?? []), [data?.offers]);
  const selectedCombo = useMemo(() => comboOffers.find((o) => o.id === selectedComboId) ?? null, [comboOffers, selectedComboId]);
  const selectedComboItems = useMemo(() => (selectedCombo ? comboItems(selectedCombo) : []), [selectedCombo]);
  const comboPrice = selectedCombo ? comboPriceOf(selectedCombo) : 0;

  const plan = sizes.find((p) => p.size === size) ?? sizes[0];
  const payMethod = method;
  // Coupons never apply to the Flex initial price.
  const isFlex = plan?.model === "Flex";
  // Active coupon for the size tiles (ignores the selected plan; Flex tiles skip it).
  const tileCoupon = data?.coupons.find((c) => c.code === code.trim().toUpperCase() && c.status === "active" && !c.isExpired);
  const coupon = isFlex ? undefined : data?.coupons.find((c) => c.code === code.trim().toUpperCase() && c.status === "active" && !c.isExpired);

  const total = selectedCombo
    ? comboPrice
    : plan
    ? computeCheckoutTotal({ catalogPrice: plan.price, weekendHoldingAddon: weekend, discountPercent: coupon?.discountPercent ?? 0, cryptoPercent: payMethod.toLowerCase().includes("crypto") ? cryptoDiscountFor(plan.size) : 0, referralBalance: data?.referralBalance ?? 0, useReferralBalance: useRef })
    : 0;
  const base = selectedCombo ? comboPrice : plan ? plan.price * (weekend ? 1.2 : 1) : 0;
  const isCrypto = payMethod.toLowerCase().includes("crypto");
  // Flex activation fee (paid only after passing) carries a flat 5% discount.
  const activationFull = Math.max(0, (plan?.realPrice ?? DEFAULT_REAL_PRICE[plan?.size ?? 100000] ?? 529) - (plan?.price ?? 9));
  const activationFee = Math.ceil(activationFull * (1 - FLEX_ACTIVATION_DISCOUNT / 100));
  const planOffers = plan ? bogoFor(data?.offers ?? [], plan.model, plan.size) : [];

  useEffect(() => {
    if (selectedCombo) {
      trackPixel("ViewContent", {
        content_name: selectedCombo.name,
        content_category: "Combo Offer",
        content_ids: [selectedCombo.id],
        content_type: "product",
        value: comboPrice,
        currency: "USD",
      });
    } else if (plan) {
      trackPixel("ViewContent", {
        content_name: `${activeModel} ${sizeLabel(plan.size)}`,
        content_category: "Challenge Plan",
        content_ids: [plan.id],
        content_type: "product",
        value: total,
        currency: "USD",
      });
    }
  }, [plan?.id, activeModel, selectedCombo?.id]);

  const place = async (expected = total) => {
    if (!selectedCombo && !plan) return;
    const isCard = method === "Card";
    // Card: check a Bullish product exists for this price before creating the order.
    const hasBullishCard = selectedCombo ? bullishIdForPrice(expected) : bullishIdForPrice(expected, plan!.price);
    if (isCard && !hasBullishCard) {
      setErr(`Card payment is not available for ${money(expected)} right now. Please pay with crypto.`);
      return;
    }
    const primaryCombo = selectedComboItems[0];
    const comboPlanId = primaryCombo
      ? `pp-${primaryCombo.model.toLowerCase().replace(/\s+/g, "-")}-${primaryCombo.size / 1000}k`
      : (plan?.id ?? "");
    setBusy(true);
    setErr("");
    try {
      const { order } = await propApi.orders.create(
        selectedCombo
          ? { offerId: selectedCombo.id, planId: comboPlanId, paymentMethod: payMethod, expectedAmount: expected }
          : { planId: plan!.id, paymentMethod: payMethod, couponUsed: coupon?.code || code.trim().toUpperCase(), weekendHoldingAddon: weekend, useReferralBalance: useRef, expectedAmount: expected },
      );

      // Meta Pixel: Track InitiateCheckout
      trackPixel("InitiateCheckout", {
        content_name: selectedCombo ? selectedCombo.name : `${activeModel} ${sizeLabel(plan!.size)}`,
        content_ids: [selectedCombo ? selectedCombo.id : plan!.id],
        content_type: "product",
        value: order.amountPaid ?? expected,
        currency: "USD",
        num_items: selectedCombo ? selectedComboItems.length : 1,
      });

      if (!payMethod.toLowerCase().includes("crypto qr")) {
        try {
          const { checkoutUrl } = await propApi.orders.pay(order.id, platform);
          trackPixel("AddPaymentInfo", {
            content_name: `Order ${order.id}`,
            value: order.amountPaid,
            currency: "USD",
            payment_method: payMethod,
          });
          window.location.href = checkoutUrl;
          return;
        } catch (e) {
          // Card: show why; the order stays Pending and can be paid from My Orders.
          if (isCard) throw e;
          // Crypto: fall back to the payment step if redirecting immediately fails.
        }
      }

      setOrder(order);
    } catch (e) {
      if (e instanceof ApiError && e.data?.code === "PRICE_CHANGED") setErr(`The price was updated to ${money(e.data.amount)}. Please review and confirm again.`);
      else setErr(e instanceof Error ? e.message : "Could not create the order");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Card><Loading label="Loading challenges…" /></Card>;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data || (!data.plans.length && !comboOffers.length)) return <Card><EmptyState title="No challenges available right now" body="Please check back soon." /></Card>;

  // Price per payment method (crypto gets an extra 5% off on selected sizes). Combo offers always stay at their exact fixed price.
  const priceFor = (crypto: boolean) => selectedCombo
    ? comboPrice
    : plan
    ? computeCheckoutTotal({ catalogPrice: plan.price, weekendHoldingAddon: weekend, discountPercent: coupon?.discountPercent ?? 0, cryptoPercent: crypto ? cryptoDiscountFor(plan.size) : 0, referralBalance: data.referralBalance, useReferralBalance: useRef })
    : 0;
  // 0 when the size has no crypto discount, or when rounding up cancels it (e.g. the $9 Flex price).
  const cryptoOff = plan && priceFor(true) < priceFor(false) ? cryptoDiscountFor(plan.size) : 0;
  const promo = selectedCombo ? undefined : (tileCoupon ?? undefined);
  const promoOffer = selectedCombo ?? data?.offers[0];
  const promoExpires = promo?.expiresAt ?? promoOffer?.expiresAt;
  const comboCapital = selectedComboItems.reduce((s, i) => s + i.size, 0);

  if (order) {
    return (
      <>
        <PageHeader title="Complete your payment" subtitle={`Order ${order.id} · ${order.planName || `${activeModel} ${sizeLabel(plan?.size ?? 0)}`}`} />
        <Card className="max-w-xl p-6">
          <PayOrder orderId={order.id} amount={order.amountPaid} paymentMethod={order.paymentMethod} platform={platform} onDone={() => (window.location.href = "/dashboard/orders")} />
        </Card>
      </>
    );
  }

  const header = (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-5">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-md border border-white/[0.08] bg-primary/10 text-primary"><Sparkles className="h-5 w-5" /></span>
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">Buy Your Challenge</h1>
          <p className="text-sm text-muted-foreground">Configure your account and complete purchase</p>
        </div>
      </div>
      <button
        onClick={() => document.getElementById("challenge-summary")?.scrollIntoView({ behavior: "smooth", block: "start" })}
        className="hidden items-center gap-2 rounded-md border border-white/10 px-3.5 py-2 text-xs font-semibold transition hover:border-primary/50 sm:flex"
      >
        <ShoppingBag className="h-3.5 w-3.5 text-primary" />Checkout
      </button>
    </div>
  );

  // Blue "virtual capital" order summary card.
  const capitalCard = (amount: number, children: ReactNode) => (
    <div id="challenge-summary" className="overflow-hidden rounded-md border border-white/[0.06] bg-[#0f1424] scroll-mt-24">
      <div className="bg-gradient-to-br from-[#1d5fff] to-[#3b8bff] px-6 pt-7 pb-16 sm:px-8">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/80">{selectedCombo ? "COMBO VIRTUAL CAPITAL" : "VIRTUAL CAPITAL"}</p>
        <p className="font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl">{money(selectedCombo ? comboCapital : (plan?.size ?? 0), 0)}</p>
      </div>
      <div className="-mt-10 space-y-3 px-4 pb-6 sm:px-6">
        <div className="rounded-md border border-white/[0.08] bg-[#131a2c] py-6 text-center">
          {!selectedCombo && base - amount > 0.005 && <p className="text-sm text-muted-foreground line-through">{money(base)}</p>}
          <p className="font-display text-4xl font-extrabold">{money(amount)}</p>
          {selectedCombo && <p className="mt-1 text-xs font-medium text-gold">Fixed combo price · {selectedComboItems.length} accounts included</p>}
        </div>
        {children}
      </div>
    </div>
  );

  const row = (label: ReactNode, value: ReactNode, cls = "") => (
    <div className={cx("flex items-center justify-between gap-3 rounded-md border border-white/[0.06] bg-[#171e31] px-4 py-3 text-sm", cls)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );

  const activationRow = activeModel === "Flex" && row(
    <span className="text-amber-400">Activation (only if you pass)</span>,
    <span className="text-amber-400"><span className="mr-1.5 text-xs font-normal text-muted-foreground line-through">{money(activationFull)}</span>{money(activationFee)}</span>,
    "border-amber-500/25 bg-amber-500/[0.06]",
  );

  const cardComboAvailable = !selectedCombo || !!bullishIdForPrice(comboPrice);
  const methods = [
    { id: "Crypto" as const, title: "Crypto", sub: "Bitcoin, Ethereum, USDT, TRX & USDC", icon: <Bitcoin className="h-7 w-7" />, amount: priceFor(true), note: selectedCombo ? "Fixed combo price" : coupon ? (cryptoOff ? `${coupon.discountPercent}% + ${cryptoOff}% extra = ${coupon.discountPercent + cryptoOff}% OFF` : `${coupon.discountPercent}% OFF applied`) : cryptoOff ? `Extra ${cryptoOff}% OFF with crypto` : "Secure crypto checkout",
      on: "border-profit/70 bg-gradient-to-b from-profit/[0.10] to-transparent shadow-[inset_0_-2px_0_0_var(--profit)]", iconCls: "border-profit/40 bg-profit/15 text-profit", priceCls: "bg-profit/15 text-profit", noteCls: "text-profit/80" },
    { id: "Card" as const, title: "Card", sub: "Visa, Mastercard & more", icon: <CreditCard className="h-7 w-7" />, amount: priceFor(false), note: selectedCombo ? (cardComboAvailable ? "Fixed combo price" : "Unavailable for this amount — use Crypto") : coupon ? `${coupon.discountPercent}% OFF applied` : "Secure card checkout",
      on: "border-primary/70 bg-gradient-to-b from-primary/[0.10] to-transparent shadow-[inset_0_-2px_0_0_var(--primary)]", iconCls: "border-primary/40 bg-primary/15 text-primary", priceCls: "bg-primary/15 text-primary", noteCls: "text-primary/80" },
  ];

  const minComboPrice = comboOffers.length ? Math.min(...comboOffers.map((o) => comboPriceOf(o))) : 0;

  return (
    <>
      {header}

      {/* Evaluation model tabs (includes Combo when active) */}
      <div className="mb-6 flex justify-center">
        <div className="grid w-full grid-cols-2 gap-1.5 rounded-md border border-white/[0.06] bg-[#121726] p-1.5 sm:flex sm:w-auto sm:max-w-full sm:flex-wrap sm:justify-center sm:gap-1">
          {comboOffers.length > 0 && (
            <button
              onClick={() => { setSelectedComboId(comboOffers[0]!.id); setErr(""); }}
              className={cx("relative min-w-0 shrink-0 rounded-md px-3 py-2.5 text-center transition sm:px-8", selectedCombo ? "bg-white text-[#1d5fff] shadow-lg" : "text-foreground/80 hover:bg-white/[0.04]")}
            >
              <span className="flex items-center justify-center gap-1.5 font-display text-[15px] font-bold">
                Combo
                <span className="rounded bg-amber-400 px-1 py-px text-[8px] font-extrabold text-black">OFFER</span>
              </span>
              <span className={cx("block text-xs", selectedCombo ? "text-[#1d5fff]/80" : "text-muted-foreground")}>
                Start for {price(minComboPrice)}
              </span>
              {selectedCombo && <Tick />}
            </button>
          )}
          {models.map((m) => {
            const meta = MODEL_META[m];
            const on = !selectedCombo && m === activeModel;
            const flexFrom = m === "Flex" ? data.plans.filter((p) => p.model === "Flex").sort((a, b) => a.price - b.price)[0]?.price : undefined;
            return (
              <button
                key={m}
                onClick={() => { setSelectedComboId(null); setModel(m); setErr(""); }}
                className={cx("relative min-w-0 shrink-0 rounded-md px-3 py-2.5 text-center transition sm:px-8 [&:last-child:nth-child(odd)]:col-span-2", on ? "bg-white text-[#1d5fff] shadow-lg" : "text-foreground/80 hover:bg-white/[0.04]")}
              >
                <span className="flex items-center justify-center gap-1.5 font-display text-[15px] font-bold">
                  {m}
                  {meta.badge && <span className="rounded bg-amber-400 px-1 py-px text-[8px] font-extrabold text-black">{meta.badge}</span>}
                </span>
                <span className={cx("block text-xs", on ? "text-[#1d5fff]/80" : "text-muted-foreground")}>
                  {flexFrom !== undefined ? `Start for ${price(flexFrom)}` : meta.sub}
                </span>
                {on && <Tick />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Account cards: combo bundles when Combo tab is active, otherwise single sizes */}
      <div className="mb-6 flex flex-wrap justify-center gap-3">
        {selectedCombo ? (
          comboOffers.map((o) => {
            const on = selectedCombo.id === o.id;
            const items = comboItems(o);
            const cPrice = comboPriceOf(o);
            const modelsText = [...new Set(items.map((x) => x.model))].join(" + ");
            return (
              <button
                key={o.id}
                onClick={() => { setSelectedComboId(o.id); setErr(""); }}
                className={cx("relative min-w-[9.5rem] rounded-md border px-6 py-4 text-center font-display transition", on ? "border-white bg-white text-[#1d5fff] shadow-lg" : "border-white/10 bg-[#121726] hover:border-white/25")}
              >
                <span className="absolute -top-2 left-3 rounded-full bg-loss px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap text-white">Combo</span>
                <span className="absolute -bottom-2 right-2 rounded-full bg-gold px-2 py-0.5 text-[9px] font-bold text-primary-foreground">{price(cPrice)}</span>
                <span className="block text-lg font-bold">{items.map((x) => sizeLabel(x.size)).join(" + ")}</span>
                <span className={cx("mt-0.5 block text-[11px] font-medium", on ? "text-[#1d5fff]/80" : "text-muted-foreground")}>{modelsText}</span>
                {on && <Tick />}
              </button>
            );
          })
        ) : (
          sizes.map((p) => {
            const on = p.size === plan?.size;
            const offer = bogoFor(data.offers, p.model, p.size)[0];
            return (
              <button
                key={p.id}
                onClick={() => { setSelectedComboId(null); setSize(p.size); setErr(""); }}
                className={cx("relative min-w-[7.5rem] rounded-md border px-6 py-4 font-display text-lg font-bold transition", on ? "border-white bg-white text-[#1d5fff] shadow-lg" : "border-white/10 bg-[#121726] hover:border-white/25")}
              >
                {isPopularSize(p.size) && <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-loss px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap text-white">Most popular</span>}
                {offer && <span className="absolute -bottom-2 right-2 rounded-full bg-gold px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground">{bogoBadge(offer)}</span>}
                {money(p.size, 0)}
                {on && <Tick />}
              </button>
            );
          })
        )}
      </div>

      {(promo || promoOffer) && (
        <div className="mb-8">
          <PromoBar discount={promo?.discountPercent} offer={promoOffer?.name} expiresAt={promoExpires} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        <div className="space-y-6">
          <section>
            <p className="mb-2 text-xs font-bold tracking-wider text-muted-foreground">PLATFORM</p>
            <div className="grid grid-cols-2 gap-3">
              {PLATFORMS.map((p) => {
                const on = p === platform;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPlatform(p)}
                    className={cx("relative flex w-full items-center gap-3 rounded-md border px-3 py-3.5 text-left transition sm:px-4", on ? "border-primary/70 bg-gradient-to-b from-primary/[0.12] to-transparent shadow-[inset_0_-2px_0_0_var(--primary)]" : "border-white/[0.08] bg-[#0f1424] hover:border-white/20")}
                  >
                    <PlatformLogo p={p} />
                    <span className="font-display text-sm font-bold leading-tight sm:text-base">{PLATFORM_META[p].name}</span>
                    {on && <Tick />}
                  </button>
                );
              })}
            </div>
          </section>

          {!selectedCombo && (
            <section>
              <p className="mb-2 text-xs font-bold tracking-wider text-muted-foreground">OPTIONAL ADDONS</p>
              <label className="flex cursor-pointer items-center gap-4 rounded-md border border-white/[0.06] bg-[#121726] px-4 py-4">
                <input type="checkbox" checked={weekend} onChange={(e) => setWeekend(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                <span className="flex-1 text-sm">
                  <span className="font-semibold">Weekend Holding</span>{" "}
                  <span className="text-muted-foreground">Hold positions over the weekend</span>
                </span>
                <span className="text-sm font-semibold text-muted-foreground">+20%</span>
              </label>
            </section>
          )}

          <section>
            <p className="mb-2 text-xs font-bold tracking-wider text-muted-foreground">PAYMENT METHOD</p>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {methods.map((m) => {
                const on = payMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { setErr(""); setMethod(m.id); }}
                    className={cx("flex flex-col items-center rounded-md border px-3 py-5 text-center transition sm:px-4", on ? m.on : "border-white/[0.08] bg-[#0f1424] hover:border-white/20")}
                  >
                    <span className={cx("flex h-12 w-12 items-center justify-center rounded-md border", m.iconCls)}>{m.icon}</span>
                    <span className="mt-3 font-display text-base font-bold">{m.title}</span>
                    <span className="mt-1 text-xs text-muted-foreground">{m.sub}</span>
                    <span className="mt-3 flex-1" />
                    <span className={cx("rounded-md px-4 py-1.5 font-display text-base font-bold", m.priceCls)}>{money(m.amount)}</span>
                    <span className={cx("mt-2 text-[11px]", m.noteCls)}>{m.note}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {capitalCard(total, (
          <>
            {selectedCombo ? (
              <>
                {row("Offer", selectedCombo.name)}
                {selectedComboItems.map((item, idx) => row(`Account ${idx + 1}`, `${sizeLabel(item.size)} · ${item.model}`))}
                {row("Platform", PLATFORM_META[platform].name)}
                {row(<span className="text-profit">Combo Total</span>, <span className="text-profit">{money(comboPrice)} (Fixed)</span>, "border-profit/30 bg-profit/[0.07]")}
              </>
            ) : (
              <>
                {row("Challenge", activeModel)}
                {row("Platform", PLATFORM_META[platform].name)}
                {weekend && row("Weekend holding", "+20%")}
                {activationRow}
                {coupon && row(<span className="text-profit">Promo {coupon.code}</span>, <span className="text-profit">-{coupon.discountPercent}%</span>, "border-profit/30 bg-profit/[0.07]")}
                {isCrypto && cryptoOff > 0 && row(<span className="text-profit">Crypto discount</span>, <span className="text-profit">-{cryptoOff}%</span>, "border-profit/30 bg-profit/[0.07]")}
              </>
            )}
            <label className="flex cursor-pointer items-center gap-3 px-1 pt-1 text-xs text-muted-foreground">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
              <span>
                I agree to the <a href="/rules" target="_blank" rel="noreferrer" className="text-primary hover:underline">Terms and Conditions</a> &{" "}
                <a href="/rules" target="_blank" rel="noreferrer" className="text-primary hover:underline">Refund Policy</a> <span className="text-loss">*</span>
              </span>
            </label>
            {err && <Note tone="error">{err}</Note>}
            <Button
              variant="primary"
              className="w-full rounded-md py-3.5 text-base"
              busy={busy}
              disabled={busy || !agree || (!selectedCombo && !plan)}
              onClick={() => place()}
            >
              <Lock className="h-4 w-4" />Pay {money(total)} with {payMethod}<ArrowRight className="h-4 w-4" />
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" />Secure checkout</p>
          </>
        ))}
      </div>
    </>
  );
}
