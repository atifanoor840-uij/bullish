import { describe, expect, it } from "vitest";
import { flexFeeAfterPass } from "@/lib/flexFee";

describe("Flex fee after passing", () => {
  it("is the rest of the full price less 5%, rounded up", () => {
    expect(flexFeeAfterPass({ size: 50000, price: 9, realPrice: 70 })).toBe(58);
    expect(flexFeeAfterPass({ size: 200000, price: 9, realPrice: 190 })).toBe(172);
  });
  it("falls back to the default full price and never goes below zero", () => {
    expect(flexFeeAfterPass({ size: 3000, price: 9, realPrice: null })).toBe(25);
    expect(flexFeeAfterPass({ size: 3000, price: 50, realPrice: 20 })).toBe(0);
  });
});
