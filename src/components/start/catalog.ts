import { useEffect, useState } from "react";
import { propApi, type Coupon, type Offer, type PricingPlan } from "@/lib/propApi";
import { isLive, isPublic } from "@/lib/offers";

export type Catalog = {
  /** Active plans; null when the API is unreachable or has none. */
  plans: PricingPlan[] | null;
  bogo: Offer | undefined;
  offers: Offer[];
  coupons: Coupon[];
  /** Coupon from ?coupon=CODE when it is valid, otherwise the biggest active one. */
  coupon: Coupon | undefined;
};

let request: Promise<Catalog> | null = null;

function load(): Promise<Catalog> {
  return Promise.all([
    propApi.catalog
      .pricingPlans()
      .then((r) => r.plans.filter((p) => p.status === "active"))
      .catch(() => []),
    propApi.catalog
      .offers()
      .then((r) => r.offers.filter((o) => isLive(o) && isPublic(o)))
      .catch(() => []),
    propApi.catalog
      .coupons()
      .then((r) => (r.coupons ?? []).filter((c) => c.status === "active" && !c.isExpired))
      .catch(() => []),
  ]).then(([plans, offers, coupons]) => {
    const code = new URLSearchParams(window.location.search).get("coupon")?.trim().toUpperCase();
    const best = [...coupons].sort((a, b) => b.discountPercent - a.discountPercent)[0];
    return {
      plans: plans.length ? plans : null,
      offers,
      coupons,
      bogo: offers.find((o) => o.type === "bogo"),
      coupon: coupons.find((c) => c.code === code) ?? best,
    };
  });
}

/** Live plans, offers and coupons from the CRM, fetched once per page load. Null while loading. */
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  useEffect(() => {
    request ??= load();
    let on = true;
    void request.then((c) => on && setCatalog(c));
    return () => {
      on = false;
    };
  }, []);
  return catalog;
}
