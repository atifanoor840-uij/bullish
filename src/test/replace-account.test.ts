import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const store = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, failAccountUpdate: false }));

vi.mock("@/server/db", () => {
  const rows = (t: string) => (store.tables[t] ??= []);
  const match = (r: Row, f: Row = {}) => Object.entries(f).every(([k, v]) => r[k] === v);
  return {
    PROOF_BUCKET: "proofs", eq: (v: unknown) => v, inList: (v: unknown) => v, signedUrl: vi.fn(), uploadObject: vi.fn(),
    db: {
      select: async (t: string, f?: Row) => rows(t).filter((r) => match(r, f)),
      one: async (t: string, f: Row) => { const r = rows(t).find((x) => match(x, f)); return r ? { ...r } : null; },
      insert: async (t: string, row: Row) => { rows(t).push({ ...row }); return [row]; },
      update: async (t: string, f: Row, patch: Row) => {
        if (t === "trading_accounts" && store.failAccountUpdate) throw new Error("db down");
        return rows(t).filter((r) => match(r, f)).map((r) => Object.assign(r, patch));
      },
    },
  };
});
vi.mock("@/server/smtp", () => ({ smtpSend: vi.fn(async () => true) }));
vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireAdmin: vi.fn(async () => ({ id: "admin", name: "Admin", role: "admin", status: "active" })),
}));

import { replaceAccount } from "@/server/handlers/accounts";
import { makeCtx } from "@/server/http";

const replace = (b: Row) => replaceAccount(makeCtx(new Request("https://x.test/api/accounts/replace", { method: "POST", body: JSON.stringify({ accountId: "100001", ...b }) })));
const manual = { platform: "MT5", login: "999", passwordMaster: "new", server: "Srv" };
const acc = () => store.tables["trading_accounts"]![0]!;
const inv = (id: string) => store.tables["challenge_inventory"]!.find((i) => i["id"] === id)!;

describe("replacing an invalid account", () => {
  beforeEach(() => {
    store.failAccountUpdate = false;
    store.tables = {
      users: [{ id: "u-1", name: "Test Trader", email: "t@example.com" }],
      pricing_plans: [{ id: "p-1", model: "Two Step", size: 5000, price: 49, status: "active" }],
      orders: [{ id: "o-1", userId: "u-1", planId: "p-1", amountPaid: 49, status: "Active", paymentMethod: "Crypto", gatewayRef: "", couponUsed: "" }],
      trading_accounts: [{
        id: "100001", userId: "u-1", orderId: "o-1", platform: "MT5", login: "111", passwordMaster: "old", passwordInvestor: "oldinv", server: "Srv",
        balance: 4800, equity: 4790, todayPl: -50, totalPl: -200, profitTarget: 400, status: "Active", phase: "Phase 1 (Evaluation)", graphLink: "https://old",
        externalStatisticsId: "old-stats", statisticsPayload: { trades: [1] }, statisticsUpdatedAt: "2026-12-01", deliveryStatus: "delivered", deliveredAt: "2026-12-01", createdAt: "2026-12-01",
      }],
      challenge_inventory: [
        { id: "inv-old", platform: "MT5", size: 5000, login: "111", password: "old", server: "Srv", status: "delivered", orderId: "o-1" },
        { id: "inv-new", platform: "MT5", size: 5000, login: "222", password: "pw2", server: "Srv", status: "available", orderId: null },
      ],
    };
  });

  it("delivers from inventory, clears the old stats and retires the old login", async () => {
    await replace({ inventoryItemId: "inv-new" });
    expect(acc()).toMatchObject({
      login: "222", passwordMaster: "pw2", passwordInvestor: "", graphLink: "", externalStatisticsId: null, statisticsPayload: null,
      balance: 5000, equity: 5000, todayPl: 0, totalPl: 0, phase: "Phase 1 (Evaluation)", status: "Active",
    });
    expect(inv("inv-new")).toMatchObject({ status: "delivered", orderId: "o-1" });
    expect(inv("inv-old")["status"]).toBe("delivered");
    const [n] = store.tables["notifications"]!;
    expect(n).toMatchObject({ userId: "u-1", channel: "email" });
    expect(n!["message"]).toContain("Login: 222");
  });

  it("delivers credentials typed by hand", async () => {
    await replace(manual);
    expect(acc()).toMatchObject({ login: "999", passwordMaster: "new" });
    expect(inv("inv-new")["status"]).toBe("available");
  });

  it("marks a hand-typed login as used when it is in stock", async () => {
    await replace({ ...manual, login: "222" });
    expect(inv("inv-new")["status"]).toBe("delivered");
  });

  it("rejects the same login, used stock, other traders' logins, failed accounts and open payouts", async () => {
    await expect(replace({ ...manual, login: "111" })).rejects.toThrow("same login");
    await expect(replace({ inventoryItemId: "inv-old" })).rejects.toThrow("no longer available");
    store.tables["trading_accounts"]!.push({ id: "100002", platform: "MT5", server: "Srv", login: "999", deliveryStatus: "delivered" });
    await expect(replace(manual)).rejects.toThrow("already delivered");
    store.tables["payouts"] = [{ id: "pay-1", accountId: "100001", status: "pending" }];
    await expect(replace({ inventoryItemId: "inv-new" })).rejects.toThrow("payout in progress");
    acc()["status"] = "Failed";
    await expect(replace({ inventoryItemId: "inv-new" })).rejects.toThrow("Only active or funded");
    expect(acc()["login"]).toBe("111");
    expect(inv("inv-new")["status"]).toBe("available");
  });

  it("returns the stock item when saving fails", async () => {
    store.failAccountUpdate = true;
    await expect(replace({ inventoryItemId: "inv-new" })).rejects.toThrow("db down");
    expect(inv("inv-new")["status"]).toBe("available");
  });
});
