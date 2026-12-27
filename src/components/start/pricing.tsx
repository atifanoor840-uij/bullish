import { useEffect, useState } from "react";
import { ArrowUpRight, Gift, Lock } from "lucide-react";
import { compareTypes, getPlan, planMeta, planTypes, sizes, type PlanType } from "@/lib/site-data";
import { bogoBadge, bogoFor, offerSummary } from "@/lib/offers";
import { price as fmtPrice, sizeLabel } from "@/lib/portal";
import { flexFeeAfterPass } from "@/lib/flexFee";
import { trackPixel } from "@/lib/metaPixel";
import { fmt } from "@/components/site/primitives";
import {
  MODEL_OF,
  TYPE_SLUG,
  setUrlParams,
  sizeFromSlug,
  typeFromSlug,
} from "@/components/site/pricing";
import { useHideChatOffer } from "@/hooks/use-hide-chat-offer";
import { SUMMARY_ID, StickyBuyBar } from "@/components/sticky-buy-bar";
import { useCatalog } from "./catalog";
import { Wrap, btnWhite, card, h2 } from "./ui";

const label = "text-sm font-semibold text-white/90";
const onStyle =
  "border-[#6d97ff] bg-[linear-gradient(180deg,#2350d8,#16307f)] shadow-[0_0_30px_-8px_#3b6bff]";

/** The two rule cards: row label, plus the start of the matching objective label in site-data. */
const RULES = [
  ["Reward target", "Reward Target"],
  ["Daily drawdown", "Daily Drawdown"],
  ["Max drawdown", "Max Drawdown"],
  ["Min winning days", "Min Winning Days"],
] as const;
const DETAILS = [
  ["Time limit", "Max Trading Days"],
  ["Reward share", "Reward Share"],
  ["Rewards", "Rewards"],
] as const;

const refundable = compareTypes.find((r) => r.label === "Refundable fee")?.values;

function ruleValue(type: PlanType, size: number, prefix: string, asPct: boolean) {
  const found = getPlan(type, size).objectives.filter((o) => o.label.startsWith(prefix));
  if (!found.length) return "None";
  const value = found
    .map((o) =>
      o.pct === undefined ? o.text : asPct ? `${o.pct}%` : fmt(Math.round((size * o.pct) / 100)),
    )
    .join(" / ");
  const kind = found[0]!.label.match(/\((Static|Trailing)\)/)?.[1];
  return kind ? `${value} ${kind.toLowerCase()}` : value;
}

function Rows({ title, rows }: { title: string; rows: [string, string | undefined][] }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0b0e18] p-5">
      <h3 className="!tracking-normal text-base font-semibold">{title}</h3>
      <dl className="mt-3">
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex items-baseline justify-between gap-4 border-b border-white/[0.06] py-3 last:border-0"
          >
            <dt className="text-white/70">{k}</dt>
            <dd
              className={`text-right font-semibold tabular-nums ${v === "None" || v === "Yes" ? "text-offer" : ""}`}
            >
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function StartPricing() {
  useHideChatOffer(80); // its promo card repeats our own offer and covers the buy buttons
  const catalog = useCatalog();
  const [type, setType] = useState<PlanType>("2-Step");
  const [size, setSize] = useState(100000);
  const [asPct, setAsPct] = useState(true);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = typeFromSlug(q.get("type"));
    const s = sizeFromSlug(q.get("size"));
    if (t) setType(t);
    if (s) setSize(s);
  }, []);

  const plans = catalog?.plans;
  const coupon = catalog?.coupon;
  const types = plans
    ? planTypes.filter((t) => plans.some((p) => p.model === MODEL_OF[t]))
    : planTypes;
  const activeType = types.includes(type) ? type : (types[0] ?? type);
  const typePlans = (plans ?? [])
    .filter((p) => p.model === MODEL_OF[activeType])
    .sort((a, b) => a.size - b.size);
  const sizeList = plans ? typePlans.map((p) => p.size) : sizes;
  const activeSize = sizeList.includes(size) ? size : (sizeList[0] ?? size);
  const plan = typePlans.find((p) => p.size === activeSize);

  // Same rules as the main pricing section: coupons never apply to the Flex initial price.
  const off = coupon && activeType !== "Flex" ? coupon.discountPercent : 0;
  const feeOf = (p: number) => (off ? Math.ceil(p - p * (off / 100)) : p);
  const fee = plan && feeOf(plan.price);
  const bogoAt = (s: number) => bogoFor(catalog?.offers ?? [], MODEL_OF[activeType], s)[0];
  const bogo = bogoAt(activeSize);
  const params = new URLSearchParams({
    ...(plan ? { plan: plan.id } : {}),
    ...(coupon ? { coupon: coupon.code } : {}),
  }).toString();
  const next = encodeURIComponent(`/dashboard/new-challenge${params ? `?${params}` : ""}`);

  return (
    <section id="challenges" className="scroll-mt-16 py-20 md:py-28">
      <Wrap>
        <h2 className={`${h2} text-center`}>Choose your evaluation</h2>

        <div className="mt-12 flex flex-wrap items-end justify-between gap-5">
          <div className="w-full lg:max-w-[46rem]">
            <p className={label} id="start-program">
              Program
            </p>
            <div
              role="group"
              aria-labelledby="start-program"
              className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.09] bg-[#11152a] p-1.5 sm:grid-cols-4"
            >
              {types.map((t) => (
                <button
                  key={t}
                  aria-pressed={t === activeType}
                  onClick={() => {
                    setType(t);
                    setUrlParams({ type: TYPE_SLUG[t] });
                  }}
                  className={`rounded-xl border px-3 py-2.5 transition ${t === activeType ? onStyle : "border-transparent hover:bg-white/[0.05]"}`}
                >
                  <span className="block font-semibold">{t}</span>
                  <span
                    className={`block text-xs sm:text-[13px] ${t === activeType ? "text-white/85" : "text-white/60"}`}
                  >
                    {planMeta[t].tagline}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div
            role="group"
            aria-label="Show limits as"
            className="flex rounded-xl border border-white/[0.09] bg-[#11152a] p-1"
          >
            {(
              [
                ["Percent", true],
                ["Dollars", false],
              ] as const
            ).map(([l, v]) => (
              <button
                key={l}
                aria-pressed={asPct === v}
                onClick={() => setAsPct(v)}
                className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition ${asPct === v ? "bg-white/[0.12]" : "text-white/60 hover:text-white"}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <p className={`${label} mt-8`} id="start-size">
          Account size
        </p>
        <div
          role="group"
          aria-labelledby="start-size"
          className="mt-3 grid grid-cols-4 gap-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
        >
          {sizeList.map((s) => {
            const p = typePlans.find((x) => x.size === s);
            const free = bogoAt(s);
            return (
              <button
                key={s}
                aria-pressed={s === activeSize}
                onClick={() => {
                  setSize(s);
                  setUrlParams({ size: `${s / 1000}k` });
                }}
                className={`rounded-2xl border px-1 py-3.5 text-center tabular-nums transition ${s === activeSize ? onStyle : "border-white/[0.07] bg-[#141a33] hover:border-white/25"}`}
              >
                <span className="block text-xl leading-tight font-semibold sm:text-2xl">
                  {sizeLabel(s)}
                </span>
                <span className="block min-h-6 font-semibold text-offer">
                  {p ? fmtPrice(feeOf(p.price)) : ""}
                </span>
                {free && (
                  <span className="block text-xs font-medium text-[#a9c1ff]">
                    {bogoBadge(free)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          className={`${card} mt-6 grid gap-3 bg-[radial-gradient(ellipse_70%_90%_at_0%_0%,#1b3fae,#0d1638_55%,#0b0f20)] p-3 lg:grid-cols-3`}
        >
          <Rows
            title="Account rules"
            rows={RULES.map(([k, prefix]) => [k, ruleValue(activeType, activeSize, prefix, asPct)])}
          />
          <Rows
            title="Rewards and terms"
            rows={[
              ...DETAILS.map(([k, prefix]): [string, string | undefined] => [
                k,
                ruleValue(activeType, activeSize, prefix, asPct),
              ]),
              ["Refundable fee", refundable?.[activeType] ? "Yes" : "No"],
            ]}
          />
          <div
            id={SUMMARY_ID}
            className="flex scroll-mt-24 flex-col rounded-xl border border-white/[0.07] bg-[#0b0e18] p-5 max-lg:order-first"
          >
            <h3 className="text-xl font-semibold">
              {sizeLabel(activeSize)} {activeType}
            </h3>
            {plan && fee !== undefined ? (
              <>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-6xl leading-none font-semibold tracking-tight tabular-nums">
                    {fmtPrice(fee)}
                  </p>
                  {off > 0 && (
                    <span className="rounded-xl bg-offer px-3.5 py-3 text-xl font-bold text-[#04140c]">
                      {off}% OFF
                    </span>
                  )}
                </div>
                {off > 0 ? (
                  <p className="mt-4 flex justify-between gap-3 rounded-full border border-offer/30 bg-offer/10 px-4 py-1.5 text-sm font-semibold tabular-nums">
                    <s className="font-normal text-white/70">{fmtPrice(plan.price)}</s>
                    <span className="text-offer">Save {fmtPrice(plan.price - fee)}</span>
                  </p>
                ) : (
                  activeType === "Flex" && (
                    <p className="mt-4 text-white/70">
                      Pay this now. You pay the remaining {fmtPrice(flexFeeAfterPass(plan))} only if you pass.
                    </p>
                  )
                )}
                {activeType !== "Flex" && (
                  <p className="mt-3 text-sm text-white/70">
                    One-time fee
                    {refundable?.[activeType] ? ", refunded with your first payout" : ""}
                  </p>
                )}
                {bogo && (
                  <p className="mt-3 flex gap-2.5 text-sm text-[#a9c1ff]">
                    <Gift className="mt-0.5 h-4 w-4 shrink-0" />
                    {offerSummary(bogo)}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-4 text-white/70">
                {catalog ? "See the current price at checkout." : "Loading price…"}
              </p>
            )}
            <div className="mt-auto pt-6">
              <a
                href={`/signup?next=${next}`}
                onClick={() =>
                  trackPixel("InitiateCheckout", {
                    content_name: `${activeType} ${sizeLabel(activeSize)}`,
                    currency: "USD",
                    ...(fee !== undefined ? { value: fee } : {}),
                  })
                }
                className={`${btnWhite} min-h-14 w-full`}
              >
                {fee !== undefined ? `Start for ${fmtPrice(fee)}` : "Start evaluation"}{" "}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <p className="mt-4 text-center text-sm text-white/70">
                Already have an account?{" "}
                <a
                  href={`/login?next=${next}`}
                  className="font-semibold text-white underline underline-offset-4"
                >
                  Log in to order
                </a>
              </p>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-white/60">
                <Lock className="h-3.5 w-3.5" /> Secure checkout by card or crypto
              </p>
            </div>
          </div>
        </div>
      </Wrap>
      {plan && fee !== undefined && (
        <StickyBuyBar
          title={`${activeType} · ${sizeLabel(activeSize)}`}
          total={fmtPrice(fee)}
          buttonCls={`${btnWhite} !min-h-11 !px-5 !text-sm`}
        />
      )}
    </section>
  );
}
