import { beforeEach, describe, expect, it, vi } from "vitest";
import { bullishIdForPrice } from "@/lib/bullishCheckout";
import { comboFor, comboItems, comboPriceOf, offerSummary } from "@/lib/offers";
import type { Offer } from "@/lib/propApi";

const store = vi.hoisted(() => ({
  offers: [] as Record<string, unknown>[],
  pricingPlans: [] as Record<string, unknown>[],
  challengePlans: [] as Record<string, unknown>[],
  orders: [] as Record<string, unknown>[],
  accounts: [] as Record<string, unknown>[],
  redemptions: [] as Record<string, unknown>[],
  updatedOffers: [] as { id: string; patch: Record<string, unknown> }[],
}));

vi.mock("@/server/db", () => ({
  PROOF_BUCKET: "proofs",
  eq: (v: unknown) => v,
  inList: (vs: unknown[]) => vs,
  signedUrl: vi.fn(),
  uploadObject: vi.fn(),
  db: {
    select: vi.fn(async (table: string, filter?: Record<string, unknown>) => {
      const rows = table === "offers" ? store.offers
        : table === "trading_accounts" ? store.accounts
        : table === "challenge_inventory" ? []
        : table === "referrals" ? []
        : [];
      if (!filter) return rows;
      return rows.filter((r) => Object.entries(filter).every(([k, v]) => (Array.isArray(v) ? v.includes(r[k]) : r[k] === v)));
    }),
    one: vi.fn(async (table: string, filter: Record<string, unknown>) => {
      const rows = table === "offers" ? store.offers
        : table === "pricing_plans" ? store.pricingPlans
        : table === "challenge_plans" ? store.challengePlans
        : table === "orders" ? store.orders
        : table === "trading_accounts" ? store.accounts
        : [];
      return rows.find((r) => Object.entries(filter).every(([k, v]) => r[k] === v)) ?? null;
    }),
    insert: vi.fn(async (table: string, row: Record<string, unknown>) => {
      if (table === "challenge_plans") store.challengePlans.push(row);
      if (table === "orders") store.orders.push(row);
      if (table === "trading_accounts") store.accounts.push(row);
      if (table === "offer_redemptions") store.redemptions.push(row);
      return [row];
    }),
    update: vi.fn(async (table: string, filter: Record<string, unknown>, patch: Record<string, unknown>) => {
      if (table === "offers") store.updatedOffers.push({ id: String(filter["id"]), patch });
      if (table === "orders") {
        const idx = store.orders.findIndex((o) => o["id"] === filter["id"]);
        if (idx >= 0) {
          store.orders[idx] = { ...store.orders[idx], ...patch };
          return [store.orders[idx]];
        }
      }
      return [{ ...filter, ...patch }];
    }),
  },
}));

vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireUser: vi.fn(async () => ({ id: "u-1", name: "Trader", email: "t@example.com", role: "trader", status: "active" })),
}));

import { activateOrder } from "@/server/core";
import { createOrder } from "@/server/handlers/orders";

describe("Combo offers", () => {
  beforeEach(() => {
    store.offers = [
      {
        id: "offer-combo-5k-3k",
        name: "$5K + $3K Combo Offer",
        type: "combo",
        status: "active",
        accountSizes: [5000, 3000],
        models: ["Two Step", "One Step"],
        userIds: [],
        accountIds: [],
        buyQuantity: 10,
        freeQuantity: 0,
        retryLimit: 0,
        maxRedemptions: 0,
        redeemedCount: 0,
      },
    ];
    store.pricingPlans = [];
    store.challengePlans = [];
    store.orders = [];
    store.accounts = [];
    store.redemptions = [];
    store.updatedOffers = [];
  });

  it("parses combo items, fixed price, and Bullish $10 card product", () => {
    const offer: Offer = {
      id: "offer-combo-5k-3k",
      name: "$5K + $3K Combo Offer",
      type: "combo",
      status: "active",
      accountSizes: [5000, 3000],
      models: ["Two Step", "Two Step"],
      userIds: [],
      accountIds: [],
      buyQuantity: 10,
      freeQuantity: 0,
      retryLimit: 0,
      maxRedemptions: 0,
      redeemedCount: 0,
      comboPrice: 10,
    };
    expect(comboFor([offer])).toHaveLength(1);
    expect(comboItems(offer)).toEqual([{ model: "Two Step", size: 5000 }, { model: "Two Step", size: 3000 }]);
    expect(comboPriceOf(offer)).toBe(10);
    expect(offerSummary(offer)).toBe("$5K Two Step + $3K Two Step · $10");
    expect(bullishIdForPrice(10)).toBe("usd-10");
  });

  it("charges the exact fixed $10 combo price regardless of payment method, coupon, or addons", async () => {
    const req = new Request("http://x/api/orders", {
      method: "POST",
      body: JSON.stringify({
        offerId: "offer-combo-5k-3k",
        planId: "pp-two-step-5k",
        paymentMethod: "Crypto",
        couponUsed: "SAVE50",
        weekendHoldingAddon: true,
        useReferralBalance: true,
        expectedAmount: 10,
      }),
    });
    const res = await createOrder({ req, url: new URL(req.url), method: "POST" } as never);
    expect(res.order.amountPaid).toBe(10);
    expect(res.order.couponUsed).toBe("COMBO:offer-combo-5k-3k");
    expect(res.order.weekendHoldingAddon).toBe(false);
    expect(res.order.referralBalanceApplied).toBe(0);
    expect(res.order.planName).toContain("Combo ($5K + $3K)");
  });

  it("rejects tampered expectedAmount for a combo order", async () => {
    const req = new Request("http://x/api/orders", {
      method: "POST",
      body: JSON.stringify({
        offerId: "offer-combo-5k-3k",
        planId: "pp-two-step-5k",
        paymentMethod: "Crypto",
        expectedAmount: 5,
      }),
    });
    await expect(createOrder({ req, url: new URL(req.url), method: "POST" } as never)).rejects.toThrow("The price changed");
  });

  it("activates all accounts in a combo with their individual sizes and models", async () => {
    const primaryOrder = {
      id: "o-100001",
      userId: "u-1",
      planId: "pp-two-step-5k",
      couponUsed: "COMBO:offer-combo-5k-3k",
      amountPaid: 10,
      paymentMethod: "Card",
      status: "Pending",
      gatewayRef: "bullish:115:platform=MT5",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.orders.push(primaryOrder);

    await activateOrder(primaryOrder, { status: "Paid", gatewayRef: "bullish:115:pay_1:platform=MT5" });

    expect(store.accounts).toHaveLength(2);
    expect(store.accounts[0]).toMatchObject({ orderId: "o-100001", balance: 5000, profitTarget: 300 });
    expect(store.accounts[1]).toMatchObject({ balance: 3000, profitTarget: 270 });
    expect(store.orders).toHaveLength(2);
    expect(store.orders[1]).toMatchObject({ planId: "pp-one-step-3k", amountPaid: 0, paymentMethod: "offer_combo" });
    expect(store.redemptions).toHaveLength(2);
    expect(store.updatedOffers).toEqual([{ id: "offer-combo-5k-3k", patch: { redeemedCount: 1 } }]);
  });
});
