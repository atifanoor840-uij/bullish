import { describe, expect, it } from "vitest";
import { bullishIdForPrice } from "@/lib/bullishCheckout";
import { CRYPTO_COINS, OTHER_COIN, coinAccepts, usableCoin } from "@/lib/cryptoCoins";

const coin = (id: string) => CRYPTO_COINS.find((c) => c.id === id)!;

describe("crypto coins at checkout", () => {
  it("blocks USDT TRC20 on small orders, with or without live minimums", () => {
    expect(coinAccepts(coin("usdttrc20"), 9)).toBe(false);
    expect(coinAccepts(coin("usdttrc20"), 13, { usdttrc20: 13.05 })).toBe(false);
    expect(coinAccepts(coin("usdttrc20"), 36, { usdttrc20: 13.05 })).toBe(true);
  });
  it("always leaves a coin that can pay the cheapest order", () => {
    expect(usableCoin("usdttrc20", 6)).toBe("usdtbsc");
    expect(usableCoin("ltc", 6, { ltc: 2.9 })).toBe("ltc");
    expect(usableCoin(OTHER_COIN, 6)).toBe(OTHER_COIN);
    expect(usableCoin("ltc", 0.5)).toBe(OTHER_COIN);
  });
});

describe("card products", () => {
  it("uses the product named after the total", () => {
    for (const total of [5, 10, 47, 300]) expect(bullishIdForPrice(total)).toBe(`usd-${total}`);
  });
  it("does not offer card for totals it cannot charge exactly", () => {
    for (const total of [0, 4, 9.4, 9.5, 301, 807, NaN]) expect(bullishIdForPrice(total)).toBeUndefined();
  });
});
