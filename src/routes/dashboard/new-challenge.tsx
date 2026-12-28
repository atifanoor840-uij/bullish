import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Bitcoin, CreditCard, Lock, ShieldCheck, Tag, X } from "lucide-react";
import { Button, Card, EmptyState, ErrorNote, Loading, Note, PageHeader, cx, useApi } from "@/components/portal/ui";
import { OfferPopup } from "@/components/landing/offer-popup";
import { PayOrder } from "@/components/portal/Checkout";
import { CoinPicker, useCoin } from "@/components/portal/CoinPicker";
import { DealBanner, DealTimer, FreeOffers } from "@/components/portal/DealUrgency";
import { dealFor } from "@/lib/deal";
import { ApiError, computeCheckoutTotal, propApi, type Order, type PricingPlan } from "@/lib/propApi";
import { fmtDate, money, price, sizeLabel } from "@/lib/portal";
import {
  BundleGrid, DEFAULT_SIZE, PLAN_TYPE, PickerSection, ProgramTabs, Row, SizeGrid, TypeTabs, activeModel, discountFor, optionCls, pickSize, plansOf,
  type Model, type Program,
} from "@/components/plan-picker";
import { bogoFor, comboFor, comboItems, comboPriceOf, covers, isLive, isPublic, offerReels, type Reel } from "@/lib/offers";
import { trackPixel } from "@/lib/metaPixel";
import { APPLY_COUPON_EVENT } from "@/components/portal/OffersTicker";
import { bullishIdForPrice } from "@/lib/bullishCheckout";
import { cryptoDiscountFor } from "@/lib/cryptoDiscount";
import { flexFeeAfterPass } from "@/lib/flexFee";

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

type Method = "Crypto" | "Card";

const PLATFORMS = ["MT5", "MT4"] as const;
const PLATFORM_META: Record<(typeof PLATFORMS)[number], { name: string; logo: string }> = {
  MT5: { name: "MetaTrader 5", logo: "/platforms/mt5.png" },
  MT4: { name: "MetaTrader 4", logo: "/platforms/mt4.png" },
};

function NewChallenge() {
  const { data, error, loading, reload } = useApi(async () => {
    const [plans, coupons, offers] = await Promise.all([
      propApi.catalog.pricingPlans(),
      propApi.catalog.coupons().catch(() => ({ coupons: [] })),
      propApi.catalog.offers().catch(() => ({ offers: [] })),
    ]);
    return {
      plans: plans.plans.filter((p) => p.status === "active"),
      coupons: coupons.coupons.filter((c) => c.status === "active" && !c.isExpired),
      offers: offers.offers.filter((o) => isLive(o) && isPublic(o)),
    };
  });

  const [program, setProgram] = useState<Program>("standard");
  const [standardModel, setStandardModel] = useState<Model>("Two Step");
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [comboId, setComboId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("MT5");
  // Crypto goes through our gateway; Card goes through the Bullish hosted checkout.
  const [method, setMethod] = useState<Method>("Crypto");
  const [weekend, setWeekend] = useState(false);
  const [code, setCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  // Set once the deep link / default coupon below has been applied.
  const [ready, setReady] = useState(false);
  // Phones: the sticky checkout bar hides once the order summary itself is on screen.
  const [summary, setSummary] = useState<HTMLDivElement | null>(null);
  const [summaryVisible, setSummaryVisible] = useState(false);
  useEffect(() => {
    if (!summary) return;
    const io = new IntersectionObserver(([e]) => setSummaryVisible(!!e?.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    io.observe(summary);
    return () => io.disconnect();
  }, [summary]);

  useEffect(() => trackPixel("PageView"), []);

  // Coupon clicked in the dashboard offers ticker while already on this page.
  useEffect(() => {
    const onApply = (e: Event) => {
      const c = (e as CustomEvent<string>).detail;
      if (c) { setCode(c.toUpperCase()); setCodeErr(""); setErr(""); }
    };
    window.addEventListener(APPLY_COUPON_EVENT, onApply);
    return () => window.removeEventListener(APPLY_COUPON_EVENT, onApply);
  }, []);

  // Deep links: ?plan=<planId>&coupon=<code> from the pricing page, ?combo=<offerId> from the bundle popup.
  useEffect(() => {
    if (!data || ready) return;
    setReady(true);
    const params = new URLSearchParams(window.location.search);
    const live = comboFor(data.offers);
    const comboParam = params.get("combo")?.trim();
    const linked = data.plans.find((p) => p.id === params.get("plan"));
    if (comboParam && live.length) {
      setProgram("bundle");
      setComboId((live.find((o) => o.id === comboParam) ?? live[0]!).id);
    } else if (linked) {
      setSize(linked.size);
      if (linked.model === "Flex") setProgram("flex");
      else setStandardModel(linked.model);
    }
    // Coupon from the URL, otherwise the best live one.
    const urlCode = params.get("coupon")?.trim().toUpperCase();
    const best = [...data.coupons].sort((a, b) => b.discountPercent - a.discountPercent)[0];
    setCode((prev) => prev || (data.coupons.find((c) => c.code === urlCode) ?? best)?.code || "");
  }, [data, ready]);

  const combos = useMemo(() => comboFor(data?.offers ?? []), [data]);
  const model = activeModel(data?.plans ?? [], program, standardModel);
  const sizes = useMemo(() => plansOf(data?.plans ?? [], model), [data, model]);

  // At most one of these is set: what the trader is buying.
  const combo = program === "bundle" ? (combos.find((o) => o.id === comboId) ?? combos[0]) : undefined;
  const plan = program === "bundle" ? undefined : pickSize(sizes, size);
  const items = combo ? comboItems(combo) : [];

  const activeCoupon = data?.coupons.find((c) => c.code === code);
  // Coupons never apply to the Flex initial price or to fixed-price bundles.
  const coupon = plan && plan.model !== "Flex" ? activeCoupon : undefined;

  const planTotal = (p: PricingPlan, crypto: boolean) =>
    computeCheckoutTotal({
      catalogPrice: p.price,
      weekendHoldingAddon: weekend,
      discountPercent: discountFor(p, activeCoupon?.discountPercent),
      cryptoPercent: crypto ? cryptoDiscountFor(p.size) : 0,
    });
  const totalFor = (m: Method) => (combo ? comboPriceOf(combo) : plan ? planTotal(plan, m === "Crypto") : 0);

  // Card products have fixed prices: only offer Card when one matches the exact total shown.
  const cardAvailable = !!bullishIdForPrice(totalFor("Card"));
  const payMethod: Method = method === "Card" && !cardAvailable ? "Crypto" : method;
  const total = totalFor(payMethod);
  const coin = useCoin(total);
  const base = plan ? plan.price * (weekend ? 1.2 : 1) : total;
  // 0 when the size has no crypto discount, or when rounding up cancels it (e.g. the $9 Flex price).
  const cryptoOff = plan && totalFor("Crypto") < totalFor("Card") ? cryptoDiscountFor(plan.size) : 0;
  const bogo = plan ? bogoFor(data?.offers ?? [], plan.model, plan.size)[0] : undefined;
  // Flex activation fee, paid only after passing.
  const activationFee = plan ? flexFeeAfterPass(plan) : 0;

  const productId = combo?.id ?? plan?.id;
  const productName = combo ? combo.name : plan ? `${plan.model} ${sizeLabel(plan.size)}` : "";
  useEffect(() => {
    if (!ready || !productId) return;
    trackPixel("ViewContent", {
      content_name: productName,
      content_category: combo ? "Combo Offer" : "Challenge Plan",
      content_ids: [productId],
      content_type: "product",
      value: total,
      currency: "USD",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per product, not on every price change
  }, [ready, productId]);

  const applyCode = () => {
    const c = codeInput.trim().toUpperCase();
    if (!c) return;
    if (!data?.coupons.some((x) => x.code === c)) {
      setCodeErr("This code is invalid or expired.");
      return;
    }
    setCode(c);
    setCodeInput("");
    setCodeErr("");
  };

  const place = async () => {
    if (!productId) return;
    if (!agree) {
      setErr("Please accept the Terms and Refund Policy to continue.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const primary = items[0];
      const { order } = await propApi.orders.create(
        combo
          ? { offerId: combo.id, planId: primary ? `pp-${primary.model.toLowerCase().replace(/\s+/g, "-")}-${primary.size / 1000}k` : "", paymentMethod: payMethod, expectedAmount: total }
          : { planId: productId, paymentMethod: payMethod, couponUsed: coupon?.code ?? "", weekendHoldingAddon: weekend, expectedAmount: total },
      );
      trackPixel("InitiateCheckout", {
        content_name: productName,
        content_ids: [productId],
        content_type: "product",
        value: order.amountPaid ?? total,
        currency: "USD",
        num_items: combo ? items.length : 1,
      });
      try {
        const { checkoutUrl } = await propApi.orders.pay(order.id, platform, payMethod === "Crypto" ? coin.coin : undefined);
        trackPixel("AddPaymentInfo", { content_name: `Order ${order.id}`, value: order.amountPaid, currency: "USD", payment_method: payMethod });
        window.location.href = checkoutUrl;
      } catch (e) {
        // Card: show why; the order stays Pending and can be paid from My Orders.
        if (payMethod === "Card") throw e;
        // Crypto: fall back to the payment step if redirecting immediately fails.
        setOrder(order);
      }
    } catch (e) {
      if (e instanceof ApiError && e.data?.code === "PRICE_CHANGED") {
        setErr(`The price was updated to ${money(e.data.amount)}. Please review and confirm again.`);
        void reload();
      } else setErr(e instanceof Error ? e.message : "Could not create the order");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Card><Loading label="Loading challenges…" /></Card>;
  if (error && !data) return <ErrorNote message={error} onRetry={reload} />;
  if (!data || (!data.plans.length && !combos.length)) return <Card><EmptyState title="No challenges available right now" body="Please check back soon." /></Card>;

  if (order) {
    return (
      <>
        <PageHeader title="Complete your payment" subtitle={`Order ${order.id} · ${order.planName || productName}`} />
        <Card className="max-w-xl p-6">
          <PayOrder orderId={order.id} amount={order.amountPaid} paymentMethod={order.paymentMethod} platform={platform} onDone={() => (window.location.href = "/dashboard/orders")} />
        </Card>
      </>
    );
  }

  const deal = productId ? dealFor({ coupon, offer: combo ?? bogo }) : null;
  const reels = offerReels(data.offers, false);
  const pickOffer = ({ model: m, bogo: o }: Reel) => {
    setProgram("standard");
    setStandardModel(m as Model);
    // The offer may not include the size picked now: move to one that gets the free accounts.
    const own = plansOf(data.plans, m as Model);
    if (o && !covers(o, m, size)) setSize(own.find((p) => covers(o, m, p.size))?.size ?? size);
    setErr("");
  };
  const freeOffers = <FreeOffers reels={reels} labelOf={(m) => PLAN_TYPE[m as Model]} selected={bogo && plan?.model} onPick={pickOffer} />;
  const refundable = plan?.model === "One Step" || plan?.model === "Two Step";
  const title = combo ? combo.name : plan ? `${plan.model === "Flex" ? "Pay After Pass" : PLAN_TYPE[plan.model]} · ${sizeLabel(plan.size)}` : "";
  const methods: { id: Method; sub: string; icon: ReactNode; disabled?: boolean }[] = [
    { id: "Crypto", sub: cryptoOff ? `Extra ${cryptoOff}% off` : "BTC, ETH, USDT", icon: <Bitcoin className="h-5 w-5" /> },
    { id: "Card", sub: cardAvailable ? "Visa, Mastercard" : "Not available for this total", icon: <CreditCard className="h-5 w-5" />, disabled: !cardAvailable },
  ];

  return (
    <>
      <OfferPopup place="buy" />
      <PageHeader title="Buy a challenge" subtitle="Pick a program, choose your size and check out." />
      {deal ? <DealBanner deal={deal} saving={base - total} onEnd={() => void reload()}>{freeOffers}</DealBanner> : <div className="mb-6 empty:hidden [&>div]:mt-0 [&>div]:border-0 [&>div]:pt-0">{freeOffers}</div>}

      <div className={cx("grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]", productId && "pb-20 lg:pb-0")}>
        <Card className="space-y-7 p-4 sm:p-6">
          <PickerSection title="Evaluation program">
            <ProgramTabs value={program} onChange={(p) => { setProgram(p); setErr(""); }} plans={data.plans} combos={combos} />
          </PickerSection>

          {program === "standard" && (
            <PickerSection title="Evaluation type">
              <TypeTabs value={model} onChange={(m) => { setStandardModel(m); setErr(""); }} plans={data.plans} />
            </PickerSection>
          )}

          {program === "bundle" ? (
            <PickerSection title="Choose your bundle">
              <BundleGrid combos={combos} selected={combo} onSelect={(id) => { setComboId(id); setErr(""); }} plans={data.plans} discountPercent={activeCoupon?.discountPercent ?? 0} />
            </PickerSection>
          ) : (
            <PickerSection title="Account size">
              <SizeGrid sizes={sizes} selected={plan} onSelect={(n) => { setSize(n); setErr(""); }} offers={data.offers} totalOf={(p) => planTotal(p, payMethod === "Crypto")} fullOf={(p) => p.price * (weekend ? 1.2 : 1)} />
            </PickerSection>
          )}

          <PickerSection title="Platform">
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {PLATFORMS.map((p) => (
                <button key={p} type="button" aria-pressed={p === platform} onClick={() => setPlatform(p)} className={cx(optionCls(p === platform), "flex items-center gap-3 p-3 text-left text-sm font-semibold")}>
                  <img src={PLATFORM_META[p].logo} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-md object-contain" />
                  {PLATFORM_META[p].name}
                </button>
              ))}
            </div>
          </PickerSection>

          {plan && (
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-background p-4 text-sm">
              <input type="checkbox" checked={weekend} onChange={(e) => { setWeekend(e.target.checked); setErr(""); }} className="h-[18px] w-[18px] shrink-0 accent-[var(--primary)]" />
              <span className="flex-1"><span className="font-semibold">Weekend holding</span> <span className="text-muted-foreground">Keep trades open over the weekend</span></span>
              <span className="text-muted-foreground">+20%</span>
            </label>
          )}
        </Card>

        {productId && (
          <div ref={setSummary} id="challenge-summary" className="scroll-mt-4 lg:sticky lg:top-6">
            <Card className="space-y-5 p-5">
              <div>
                <p className="text-xs text-muted-foreground">Order summary</p>
                <p className="mt-1 font-display text-lg font-semibold">{title}</p>
              </div>

              <div className="space-y-2.5">
                {items.map((i, n) => <Row key={n} label={`Account ${n + 1}`} value={`${sizeLabel(i.size)} ${i.model}`} />)}
                {plan && <Row label={weekend ? "Price with weekend holding" : "Price"} value={price(base)} />}
                <Row label="Platform" value={PLATFORM_META[platform].name} />
                {coupon && <Row label="Discount" value={`-${coupon.discountPercent}%`} cls="text-profit" />}
                {payMethod === "Crypto" && cryptoOff > 0 && <Row label="Crypto discount" value={`-${cryptoOff}%`} cls="text-profit" />}
                {bogo && plan && <Row label="Free with this order" value={`${bogo.freeQuantity || 1} × ${sizeLabel(plan.size)} account`} cls="text-profit" />}
                {plan?.model === "Flex" && <Row label="Pay later, only if you pass" value={price(activationFee)} />}
              </div>

              {plan && plan.model !== "Flex" && (
                <div>
                  {coupon ? (
                    <div className="flex items-center gap-2 rounded-xl border border-profit/30 bg-profit/[0.07] px-3 py-2.5 text-sm">
                      <Tag className="h-4 w-4 shrink-0 text-profit" />
                      <span className="flex-1"><span className="font-semibold">{coupon.code}</span> applied{coupon.expiresAt && <span className="text-xs text-muted-foreground"> · ends {fmtDate(coupon.expiresAt)}</span>}</span>
                      <button type="button" aria-label="Remove code" onClick={() => setCode("")} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
                    </div>
                  ) : (
                    <form onSubmit={(e) => { e.preventDefault(); applyCode(); }} className="flex items-center gap-2 rounded-xl border border-white/10 bg-background p-1.5 focus-within:border-primary/60">
                      <input value={codeInput} onChange={(e) => { setCodeInput(e.target.value); setCodeErr(""); }} aria-label="Discount code" placeholder="Discount code" className="min-w-0 flex-1 bg-transparent px-2 text-sm uppercase outline-none placeholder:text-muted-foreground placeholder:normal-case" />
                      <Button type="submit" variant="primary" size="sm">Apply</Button>
                    </form>
                  )}
                  {codeErr && <p role="alert" className="mt-1.5 text-xs text-loss">{codeErr}</p>}
                </div>
              )}

              <div className="border-t border-white/[0.08] pt-5 text-center">
                <p className="text-sm text-muted-foreground">{plan?.model === "Flex" ? "Pay today" : "Total"}</p>
                <p className="mt-1 flex items-baseline justify-center gap-2">
                  {base - total > 1 && <span className="text-base text-muted-foreground line-through">{price(base)}</span>}
                  <span className="font-display text-4xl font-bold tabular-nums">{price(total)}</span>
                </p>
                {plan?.model !== "Flex" && <p className="mt-1 text-xs text-muted-foreground">One-time fee{refundable && ", refunded with your first payout"}</p>}
                {deal && <DealTimer deal={deal} className="mt-3" />}
              </div>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Payment method">
                {methods.map((m) => {
                  const on = m.id === payMethod;
                  return (
                    <button key={m.id} type="button" aria-pressed={on} disabled={m.disabled} onClick={() => { setMethod(m.id); setErr(""); }} className={cx("rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50", on ? "border-primary bg-primary/10" : "border-white/10 bg-background hover:border-white/25")}>
                      <span className="flex items-center gap-2 text-sm font-semibold"><span className={on ? "text-primary" : "text-muted-foreground"}>{m.icon}</span>{m.id}</span>
                      <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{m.sub}</span>
                    </button>
                  );
                })}
              </div>

              {payMethod === "Crypto" && <CoinPicker {...coin} />}

              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setErr(""); }} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
                <span>I agree to the <a href="/rules" target="_blank" rel="noreferrer" className="text-primary hover:underline">Terms and Refund Policy</a></span>
              </label>

              {err && <Note tone="error">{err}</Note>}
              <Button variant="primary" className="w-full rounded-xl py-3.5 text-base" busy={busy} onClick={() => void place()}>
                <Lock className="h-4 w-4" />Pay {price(total)}<ArrowRight className="h-4 w-4" />
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" />You finish payment on a secure checkout page</p>
              <div className="border-t border-white/[0.08] pt-4">
                <p className="text-sm font-semibold">After you pay</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
                  <li>We confirm your payment.</li>
                  <li>Your {PLATFORM_META[platform].name} login is sent by email and shown in your dashboard.</li>
                  <li>You start trading. There is no time limit.</li>
                </ol>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Phones: keep the total and checkout in reach, just above the bottom nav. */}
      {productId && !summaryVisible && (
        <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-white/10 bg-card px-4 py-2.5 lg:hidden">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs text-muted-foreground">{title}</span>
            <span className="block font-display text-lg leading-6 font-bold">{price(total)}</span>
            {deal && <span className="block"><DealTimer deal={deal} /></span>}
          </span>
          <Button variant="primary" onClick={() => summary?.scrollIntoView({ behavior: "smooth", block: "start" })}>Checkout<ArrowRight className="h-4 w-4" /></Button>
        </div>
      )}
    </>
  );
}
