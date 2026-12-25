/** The time- or quantity-limited deal applied to an order, built only from real coupon / offer data. */
import type { Coupon, Offer } from "@/lib/propApi";

export type Deal = { label: string; endsAt?: number; spotsLeft?: number };

/** Show remaining redemptions only once they are actually running low. */
const LOW_SPOTS = 50;
/** Deadlines further away than this are not urgent, so no timer is shown. */
const SOON_MS = 14 * 86_400_000;

/** BOGO names are internal CRM labels, so describe the offer instead. */
const offerLabel = (o: Offer) => (o.type === "bogo" ? `Buy ${o.buyQuantity || 1}, get ${o.freeQuantity || 1} free` : o.name);

/** Null when nothing about the order is actually running out. */
export function dealFor({ coupon, offer }: { coupon?: Coupon | undefined; offer?: Offer | undefined }, now = Date.now()): Deal | null {
  const end = (d?: string | null) => {
    const t = d ? new Date(d).getTime() : NaN;
    return t > now && t - now <= SOON_MS ? t : undefined;
  };
  const deals = [
    ...(coupon ? [{ label: `${coupon.discountPercent}% off`, endsAt: end(coupon.expiresAt) }] : []),
    ...(offer ? [{ label: offerLabel(offer), endsAt: end(offer.expiresAt) }] : []),
  ];
  if (!deals.length) return null;
  // The deal that runs out first is the one worth showing.
  const first = deals.sort((a, b) => (a.endsAt ?? Infinity) - (b.endsAt ?? Infinity))[0]!;
  const spots = offer?.maxRedemptions ? offer.maxRedemptions - (offer.redeemedCount || 0) : 0;
  const low = spots > 0 && spots <= LOW_SPOTS;
  if (!first.endsAt && !low) return null;
  return {
    label: low && !first.endsAt ? offerLabel(offer!) : first.label,
    ...(first.endsAt ? { endsAt: first.endsAt } : {}),
    // A count next to another deal's name would be misleading.
    ...(low && (!first.endsAt || first.label === offerLabel(offer!)) ? { spotsLeft: spots } : {}),
  };
}

export function timeParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}
