import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ order: {} as Record<string, unknown> }));

vi.mock("@/server/db", () => ({
  PROOF_BUCKET: "proofs",
  eq: (v: unknown) => v,
  inList: (v: unknown[]) => v,
  signedUrl: vi.fn(),
  uploadObject: vi.fn(),
  db: {
    one: vi.fn(async (table: string) => (table === "orders" ? store.order : null)),
    select: vi.fn(async () => []),
    update: vi.fn(async (_t: string, _f: unknown, patch: Record<string, unknown>) => [Object.assign(store.order, patch)]),
  },
}));
vi.mock("@/server/core", async (orig) => ({
  ...(await orig<typeof import("@/server/core")>()),
  withPlanNames: vi.fn(async (o: unknown[]) => o.map((x) => ({ ...(x as object), planName: "Two Step $3K" }))),
}));
vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireUser: vi.fn(async () => ({ id: "u-1", role: "trader" })),
}));

import { payOrder } from "@/server/handlers/orders";

const gateway = vi.fn(async (_url: string, _init: { body: string }) => Response.json({ id: 1, invoice_url: "https://nowpayments.io/payment/?iid=1" }));
const pay = (b: object) => {
  const req = new Request("http://x/api/orders/pay", { method: "POST", body: JSON.stringify({ orderId: "o-1", ...b }), headers: { "Content-Type": "application/json" } });
  return payOrder({ req, url: new URL(req.url), method: "POST" } as never) as Promise<{ provider: string; checkoutUrl: string }>;
};
const sent = () => JSON.parse(gateway.mock.calls[0]![1].body) as Record<string, unknown>;

describe("paying an order", () => {
  beforeEach(() => {
    gateway.mockClear();
    vi.stubGlobal("fetch", gateway);
    store.order = { id: "o-1", userId: "u-1", planId: "pp-two-step-3k", status: "Pending", paymentMethod: "Crypto", amountPaid: 6 };
  });

  it("locks the invoice to the picked coin and returns cancelled buyers to this order", async () => {
    await pay({ coin: "ltc" });
    expect(sent()).toMatchObject({ pay_currency: "ltc", price_amount: 6 });
    expect(sent()["cancel_url"]).toMatch(/\/dashboard\/orders\?pay=o-1$/);
  });

  it("lets the buyer choose on the gateway for other or unknown coins", async () => {
    await pay({ coin: "other" });
    expect(sent()).not.toHaveProperty("pay_currency");
  });

  it("switches a card order without a card product to crypto", async () => {
    Object.assign(store.order, { paymentMethod: "Card", amountPaid: 303 });
    await expect(pay({})).rejects.toThrow(/not available/);
    expect((await pay({ coin: "usdtbsc" })).provider).toBe("nowpayments");
    expect(store.order["paymentMethod"]).toBe("Crypto");
  });

  it("keeps a payable card order on card", async () => {
    Object.assign(store.order, { paymentMethod: "Card", amountPaid: 9 });
    const r = await pay({ coin: "ltc" });
    expect(r.provider).toBe("bullish");
    expect(r.checkoutUrl).toContain("id=usd-9&");
    expect(gateway).not.toHaveBeenCalled();
  });
});
