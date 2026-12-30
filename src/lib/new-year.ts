/** New Year Sale: a seasonal name for the deals that are really live in the CRM. */
import type { Coupon, Offer } from "@/lib/propApi";
import { bogoHeadline, isLive, isPublic } from "@/lib/offers";
import { sizeLabel } from "@/lib/portal";

export type NewYearSale = {
  year: number;
  /** "Buy 1, get up to 3 free"; undefined when only the coupon is live. */
  free: string | undefined;
  /** "$50K, $100K"; empty when every size counts or the offers differ. */
  sizes: string;
  coupon: Coupon | undefined;
  /** The deal that ends first. */
  ends: { what: string; at: number } | undefined;
};

/** The year being celebrated from 26 December to 7 January, otherwise null. */
export function newYear(now = Date.now()) {
  const d = new Date(now);
  if (d.getMonth() === 11 && d.getDate() >= 26) return d.getFullYear() + 1;
  if (d.getMonth() === 0 && d.getDate() <= 7) return d.getFullYear();
  return null;
}

/** Null outside the season, or when no free-account offer or coupon is live. */
export function newYearSale(
  offers: Offer[],
  coupons: Coupon[],
  now = Date.now(),
): NewYearSale | null {
  const year = newYear(now);
  if (!year) return null;
  const time = (d?: string | null) => (d ? new Date(d).getTime() : Infinity);
  const bogos = offers.filter((o) => o.type === "bogo" && isLive(o, now) && isPublic(o));
  const coupon = coupons
    .filter((c) => c.status === "active" && !c.isExpired && time(c.expiresAt) > now)
    .sort((a, b) => b.discountPercent - a.discountPercent)[0];
  if (!bogos.length && !coupon) return null;

  const sizes = bogos.map((o) =>
    (o.accountSizes ?? [])
      .map(Number)
      .sort((a, b) => a - b)
      .map(sizeLabel)
      .join(", "),
  );
  const ends = [
    ...(coupon
      ? [{ what: `${coupon.discountPercent}% off ends in`, at: time(coupon.expiresAt) }]
      : []),
    ...(bogos.length
      ? [{ what: "Free accounts end in", at: Math.min(...bogos.map((o) => time(o.expiresAt))) }]
      : []),
  ]
    .filter((e) => Number.isFinite(e.at))
    .sort((a, b) => a.at - b.at)[0];
  return {
    year,
    free: bogos.length ? bogoHeadline(bogos) : undefined,
    sizes: sizes.every((s) => s === sizes[0]) ? (sizes[0] ?? "") : "",
    coupon,
    ends,
  };
}
