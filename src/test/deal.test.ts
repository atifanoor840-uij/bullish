import { describe, expect, it } from "vitest";
import { dealFor, timeParts } from "@/lib/deal";
import type { Coupon, Offer } from "@/lib/propApi";

const now = Date.parse("2026-01-01T00:00:00Z");
const coupon = (expiresAt?: string) => ({ code: "X", discountPercent: 30, status: "active", ...(expiresAt ? { expiresAt } : {}) }) as Coupon;
const offer = (o: Partial<Offer>) => ({ name: "internal", type: "bogo", buyQuantity: 1, freeQuantity: 1, maxRedemptions: 0, redeemedCount: 0, ...o }) as Offer;

describe("dealFor", () => {
  it("shows no deadline when the CRM has none, or it is far away", () => {
    expect(dealFor({}, now)).toBeNull();
    expect(dealFor({ coupon: coupon() }, now)).toBeNull();
    expect(dealFor({ coupon: coupon("2026-06-01T00:00:00Z") }, now)).toBeNull();
  });
  it("picks the deal that ends first", () => {
    const d = dealFor({ coupon: coupon("2026-01-05T00:00:00Z"), offer: offer({ expiresAt: "2026-01-03T00:00:00Z" }) }, now);
    expect(d).toEqual({ label: "Buy 1, get 1 free", endsAt: Date.parse("2026-01-03T00:00:00Z") });
  });
  it("shows remaining spots only when limited and low, next to the right offer", () => {
    expect(dealFor({ offer: offer({ maxRedemptions: 100, redeemedCount: 93 }) }, now)?.spotsLeft).toBe(7);
    expect(dealFor({ offer: offer({ maxRedemptions: 1000 }) }, now)?.spotsLeft).toBeUndefined();
    expect(dealFor({ coupon: coupon("2026-01-02T00:00:00Z"), offer: offer({ maxRedemptions: 5 }) }, now)?.spotsLeft).toBeUndefined();
  });
  it("splits time", () => {
    expect(timeParts(90_061_000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1 });
  });
});
