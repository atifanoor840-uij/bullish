import { describe, expect, it } from "vitest";
import { cryptoDiscountFor } from "@/lib/cryptoDiscount";
import { computeCheckoutTotal } from "@/lib/propApi";

describe("crypto discount", () => {
  it("applies only to 50K, 100K and 200K accounts", () => {
    expect([3000, 5000, 10000, 25000, 50000, 100000, 200000].map(cryptoDiscountFor)).toEqual([0, 0, 0, 0, 5, 5, 5]);
  });

  it("stacks on top of the coupon", () => {
    const total = (size: number) => computeCheckoutTotal({ catalogPrice: 200, discountPercent: 70, cryptoPercent: cryptoDiscountFor(size) });
    expect(total(50000)).toBe(50);
    expect(total(25000)).toBe(60);
  });
});
