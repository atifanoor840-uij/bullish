import { describe, expect, it } from "vitest";
import { newYear, newYearSale } from "@/lib/new-year";
import type { Coupon, Offer } from "@/lib/propApi";

const now = new Date(2026, 11, 30, 12).getTime();
const at = (h: number) => new Date(now + h * 3_600_000).toISOString();
const bogo = (freeQuantity: number, h = 40, extra: Partial<Offer> = {}) =>
  ({
    id: `b${freeQuantity}`,
    name: "BOGO",
    type: "bogo",
    status: "active",
    expiresAt: at(h),
    accountSizes: [100000, 50000],
    models: [],
    userIds: [],
    accountIds: [],
    buyQuantity: 1,
    freeQuantity,
    retryLimit: 0,
    maxRedemptions: 0,
    redeemedCount: 0,
    ...extra,
  }) as Offer;
const coupon = (h: number) =>
  ({ code: "XMAS26", discountPercent: 70, status: "active", expiresAt: at(h) }) as Coupon;

describe("new year sale", () => {
  it("runs from 26 December to 7 January", () => {
    expect(newYear(new Date(2026, 11, 25, 23).getTime())).toBeNull();
    expect(newYear(new Date(2026, 11, 26).getTime())).toBe(2027);
    expect(newYear(new Date(2027, 0, 7, 23).getTime())).toBe(2027);
    expect(newYear(new Date(2027, 0, 8).getTime())).toBeNull();
  });

  it("counts down to the deal that ends first", () => {
    const sale = newYearSale([bogo(1), bogo(3)], [coupon(20)], now)!;
    expect(sale).toMatchObject({
      year: 2027,
      free: "Buy 1, get up to 3 free",
      sizes: "$50K, $100K",
    });
    expect(sale.ends).toEqual({ what: "70% off ends in", at: now + 20 * 3_600_000 });
  });

  it("drops an ended coupon and keeps the free accounts", () => {
    const sale = newYearSale([bogo(1)], [coupon(-1)], now)!;
    expect(sale.coupon).toBeUndefined();
    expect(sale.ends?.what).toBe("Free accounts end in");
  });

  it("is hidden without a live public deal, or for a combo alone", () => {
    expect(newYearSale([bogo(1, -1), bogo(2, 40, { userIds: ["u1"] })], [], now)).toBeNull();
    expect(newYearSale([bogo(0, 40, { type: "combo" })], [], now)).toBeNull();
  });
});
