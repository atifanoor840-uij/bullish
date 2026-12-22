import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { PLAN_TYPE, discountFor } from "@/components/plan-picker";
import { comboFor, comboPriceOf } from "@/lib/offers";
import { price, sizeLabel } from "@/lib/portal";
import { computeCheckoutTotal, propApi } from "@/lib/propApi";

type Picked = { title: string; total: number; full: number };

/** The plan or bundle inside a post-auth target such as "/dashboard/new-challenge?plan=…&coupon=…". */
async function loadPicked(next: string): Promise<Picked | null> {
  const q = new URLSearchParams(next.split("?")[1] ?? "");
  const comboId = q.get("combo");
  if (comboId) {
    const { offers } = await propApi.catalog.offers();
    const combo = comboFor(offers).find((o) => o.id === comboId);
    return combo
      ? { title: combo.name, total: comboPriceOf(combo), full: comboPriceOf(combo) }
      : null;
  }
  const [{ plans }, { coupons }] = await Promise.all([
    propApi.catalog.pricingPlans(),
    propApi.catalog.coupons().catch(() => ({ coupons: [] })),
  ]);
  const plan = plans.find((p) => p.id === q.get("plan") && p.status === "active");
  if (!plan) return null;
  // Same choice as the buy page: the coupon from the URL, otherwise the best live one.
  const live = coupons
    .filter((c) => c.status === "active" && !c.isExpired)
    .sort((a, b) => b.discountPercent - a.discountPercent);
  const coupon = live.find((c) => c.code === q.get("coupon")?.toUpperCase()) ?? live[0];
  return {
    title: `${plan.model === "Flex" ? "Pay After Pass" : PLAN_TYPE[plan.model]} · ${sizeLabel(plan.size)}`,
    total: computeCheckoutTotal({
      catalogPrice: plan.price,
      discountPercent: discountFor(plan, coupon?.discountPercent),
    }),
    full: plan.price,
  };
}

/** Reminds traders on the login / signup pages what they picked and what it costs. */
export function OrderingNote({ next }: { next: string }) {
  const [picked, setPicked] = useState<Picked | null>(null);
  useEffect(() => {
    let on = true;
    loadPicked(next)
      .then((p) => on && setPicked(p))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [next]);
  return (
    <div className="mt-5 flex min-h-16 items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs">
      <ShoppingCart className="h-4 w-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1">
        {picked && <span className="block truncate text-sm font-semibold">{picked.title}</span>}
        Your challenge is saved. You can review it before you pay.
      </p>
      {picked && (
        <p className="shrink-0 text-right tabular-nums">
          {picked.full - picked.total > 1 && (
            <s className="block text-muted-foreground">{price(picked.full)}</s>
          )}
          <span className="font-display text-lg leading-6 font-bold">{price(picked.total)}</span>
        </p>
      )}
    </div>
  );
}
