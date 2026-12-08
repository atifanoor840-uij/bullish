import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const store = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));

vi.mock("@/server/db", () => {
  const rows = (t: string) => (store.tables[t] ??= []);
  const match = (r: Row, f: Row = {}) => Object.entries(f).every(([k, v]) => r[k] === v);
  return {
    PROOF_BUCKET: "proofs", eq: (v: unknown) => v, inList: (v: unknown) => v, signedUrl: vi.fn(), uploadObject: vi.fn(),
    db: {
      select: async (t: string, f?: Row) => rows(t).filter((r) => match(r, f)),
      one: async (t: string, f: Row) => { const r = rows(t).find((x) => match(x, f)); return r ? { ...r } : null; },
      insert: async (t: string, row: Row) => {
        if (row["id"] && rows(t).some((r) => r["id"] === row["id"])) throw Object.assign(new Error("duplicate"), { code: "23505" });
        rows(t).push({ ...row });
        return [row];
      },
      update: async (t: string, f: Row, patch: Row) => rows(t).filter((r) => match(r, f)).map((r) => Object.assign(r, patch)),
    },
  };
});
vi.mock("@/server/smtp", () => ({ smtpSend: vi.fn(async () => true) }));
vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireAdmin: vi.fn(async () => ({ id: "admin", name: "Admin", role: "admin", status: "active" })),
}));

import { activateOrder } from "@/server/core";
import { saveAccount } from "@/server/handlers/accounts";
import { makeCtx, sha256Hex } from "@/server/http";
import type { DBOrder } from "@/server/types";

const order = (patch: Partial<DBOrder> = {}): DBOrder => ({
  id: "o-1", userId: "u-1", planId: "p-1", couponUsed: "", amountPaid: 49, paymentMethod: "Crypto", status: "Pending",
  gatewayRef: "", createdAt: "2026-01-01", updatedAt: "2026-01-01", ...patch,
});
const inventory = { id: "inv-1", platform: "MT5", size: 5000, status: "available", login: "111", password: "pw", server: "Srv", createdAt: "2026-01-01" };
const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status: 200 }));
const metaEvents = (pixelId = "29666237749727647") => fetchMock.mock.calls
  .filter(([u]) => String(u).includes(`graph.facebook.com/v19.0/${pixelId}/events`))
  .map(([, init]) => JSON.parse(String(init!.body)).data[0]);
const deliver = (id: string, extra: Row = {}) => saveAccount(makeCtx(new Request("https://x.test/api/accounts", {
  method: "POST", body: JSON.stringify({ id, platform: "MT5", login: "222", passwordMaster: "pw", server: "Srv", ...extra }),
})));

describe("Meta Purchase on account delivery", () => {
  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("META_CAPI_TOKEN_2", "");
    vi.stubEnv("META_TEST_EVENT_CODE", "");
    store.tables = {
      users: [{ id: "u-1", name: "Test Trader", email: "T@Example.com", phone: "+1 555 0100" }],
      pricing_plans: [{ id: "p-1", model: "Two Step", size: 5000, price: 49, status: "active" }],
      orders: [order()],
    };
  });

  it("fires on automatic delivery with the order value and hashed trader details", async () => {
    store.tables["challenge_inventory"] = [{ ...inventory }];
    await activateOrder(order(), { status: "Paid" });
    const [e, ...more] = metaEvents();
    expect(more).toHaveLength(0);
    expect(e).toMatchObject({ event_name: "Purchase", event_id: "purchase-o-1", custom_data: { value: 49, currency: "USD", order_id: "o-1" } });
    expect(e.user_data.em).toBe(await sha256Hex("t@example.com"));
    expect(e.user_data.client_ip_address).toBeUndefined();
    expect(store.tables["pixel_events"]).toMatchObject([{ status: "sent", error: null, orderId: "o-1" }]);
  });

  it("waits for the admin when there is no stock, then fires once even if credentials are edited", async () => {
    const { account } = await activateOrder(order(), { status: "Paid" });
    expect(metaEvents()).toHaveLength(0);
    await deliver(account!.id);
    expect(metaEvents()).toHaveLength(1);
    await deliver(account!.id, { login: "333" });
    expect(metaEvents()).toHaveLength(1);
  });

  it("does not fire again when the order's account is re-created", async () => {
    store.tables["challenge_inventory"] = [{ ...inventory }];
    await activateOrder(order(), { status: "Paid" });
    store.tables["trading_accounts"] = [];
    await deliver("999999", { orderId: "o-1" });
    expect(metaEvents()).toHaveLength(1);
  });

  it("skips free orders and later stages", async () => {
    store.tables["orders"] = [order({ amountPaid: 0, paymentMethod: "free_retry" }), order({ id: "o-2" })];
    await deliver("100001", { orderId: "o-1" });
    await deliver("100002", { orderId: "o-2", phase: "Phase 2 (Verification)", login: "444" });
    expect(metaEvents()).toHaveLength(0);
  });

  it("sends to both pixels with the same event id", async () => {
    vi.stubEnv("META_CAPI_TOKEN_2", "test-token");
    store.tables["challenge_inventory"] = [{ ...inventory }];
    await activateOrder(order(), { status: "Paid" });
    expect(metaEvents().map((e) => e.event_id)).toEqual(["purchase-o-1"]);
    expect(metaEvents("2083554142316697").map((e) => e.event_id)).toEqual(["purchase-o-1"]);
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes("/2083554142316697/events?access_token=test-token"))).toBe(true);
  });

  it("still delivers when Meta is down", async () => {
    store.tables["challenge_inventory"] = [{ ...inventory }];
    fetchMock.mockRejectedValue(new Error("offline"));
    const { account } = await activateOrder(order(), { status: "Paid" });
    expect(account!.deliveryStatus).toBe("delivered");
    expect(store.tables["pixel_events"]).toMatchObject([{ status: "failed", error: expect.stringContaining("offline") }]);
  });
});
