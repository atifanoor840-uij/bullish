import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DBAccount, DBOrder } from "@/server/types";

// In-memory stand-in for the Supabase layer: records every update and applies it to `rows`.
const rows = new Map<string, Record<string, unknown>>();
const updates: { table: string; filter: Record<string, unknown>; patch: Record<string, unknown> }[] = [];
const notifications: string[] = [];
const audits: string[] = [];

vi.mock("@/server/db", () => ({
  eq: (v: unknown) => `eq.${v}`,
  neq: (v: unknown) => `neq.${v}`,
  inList: (vs: unknown[]) => `in.(${vs.join(",")})`,
  db: {
    one: async (table: string, filter: Record<string, string>) => (table === "trading_accounts" ? (rows.get(filter["id"]!.slice(3)) ?? null) : table === "orders" ? order : null),
    select: async () => [],
    insert: async (_t: string, row: unknown) => [row],
    remove: async () => {},
    update: async (table: string, filter: Record<string, string>, patch: Record<string, unknown>) => {
      updates.push({ table, filter, patch });
      if (table !== "trading_accounts") return [];
      const row = rows.get(filter["id"]!.slice(3));
      // Honour the optimistic `status` filter like PostgREST would.
      if (!row || (filter["status"] && `eq.${row["status"]}` !== filter["status"])) return [];
      Object.assign(row, patch);
      return [{ ...row }];
    },
  },
}));
vi.mock("@/server/core", async (orig) => ({
  ...(await orig<typeof import("@/server/core")>()),
  notify: async (_u: string, title: string) => void notifications.push(title),
  audit: async (_a: unknown, action: string) => void audits.push(action),
}));

vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireAdmin: async () => ({ id: "admin-1", name: "Admin" }),
}));

const { decorateAndEnforce, recheckAccount } = await import("@/server/handlers/accounts");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const recheck = (accountId: string) => recheckAccount({ req: new Request("http://x", { method: "POST", body: JSON.stringify({ accountId }) }) } as any);

const order: DBOrder = {
  id: "ord-1", userId: "u1", planId: "pp-two-step-100k", couponUsed: "", amountPaid: 500, paymentMethod: "card",
  status: "Live Active", gatewayRef: "ref", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
};
const recent = new Date(Date.now() - 2 * 864e5);
while (recent.getUTCDay() === 0 || recent.getUTCDay() === 6) recent.setUTCDate(recent.getUTCDate() - 1);
const day = recent.toISOString().slice(0, 10);

const account = (over: Partial<DBAccount> = {}): DBAccount => {
  const a: DBAccount = {
    id: "acc-1", userId: "u1", orderId: "ord-1", platform: "MT5", login: "1", passwordMaster: "p", passwordInvestor: "i",
    server: "s", balance: 100000, equity: 100000, profitTarget: 6000, todayPl: 0, totalPl: 0, status: "Active",
    phase: "Phase 1 (Evaluation)", graphLink: "", deliveryStatus: "delivered", deliveredAt: day, createdAt: day,
    externalStatisticsId: null, statisticsUpdatedAt: day, weekendHoldingAddon: false,
    statisticsPayload: { trades: [{ ticket: "1", symbol: "EURUSD", volume: 1, open_time: `${day}T10:00:00Z`, close_time: `${day}T10:30:00Z`, net_profit: 50 }] },
    ...over,
  };
  rows.set(a.id, { ...a });
  return a;
};
const shortHold = { trades: [{ ticket: "2", symbol: "EURUSD", volume: 1, open_time: `${day}T10:00:00Z`, close_time: `${day}T10:01:00Z`, net_profit: 50 }] };
const funded = { phase: "Funded (Live)" } as const;

describe("auto-fail on hard rule breach", () => {
  beforeEach(() => {
    rows.clear();
    updates.length = 0;
    notifications.length = 0;
  });

  it("leaves a clean account alone", async () => {
    const res = await decorateAndEnforce(account(), order);
    expect(res.status).toBe("Active");
    expect(updates).toEqual([]);
  });

  it("fails the account, its order and emails the trader on a breach", async () => {
    const res = await decorateAndEnforce(account({ ...funded, statisticsPayload: shortHold }), order);
    expect(res.status).toBe("Failed");
    expect(res.breachReason).toContain("Minimum Holding Time");
    expect(updates.find((u) => u.table === "orders")?.patch["status"]).toBe("Failed");
    expect(notifications).toEqual(["Challenge failed"]);
  });

  it("names the violating trade in the reason and stores it with the breach", async () => {
    const res = await decorateAndEnforce(account({ ...funded, statisticsPayload: shortHold }), order);
    expect(res.breachReason).toContain("Trade #2 (60s)");
    const stored = (res.statisticsPayload as { ruleBreach: { trades: { ticket: string; holdSeconds: number; rule: string }[] } }).ruleBreach.trades;
    expect(stored).toEqual([expect.objectContaining({ ticket: "2", holdSeconds: 60, rule: "Minimum Holding Time (3 Min)" })]);
  });

  it("fails only once when two requests race", async () => {
    const a = account({ ...funded, statisticsPayload: shortHold });
    await Promise.all([decorateAndEnforce(a, order), decorateAndEnforce(a, order)]);
    expect(notifications).toHaveLength(1);
  });

  it("does not re-fail an account the admin reinstated for that breach", async () => {
    const res = await decorateAndEnforce(account({ ...funded, statisticsPayload: { ...shortHold, _waivedBreaches: ["minimum-holding-time"] } }), order);
    expect(res.status).toBe("Active");
    expect(res.ruleChecks.find((c) => c.id === "minimum-holding-time")?.status).toBe("warning");
    expect(notifications).toEqual([]);
  });

  it("does not apply the 3-minute rule in the challenge phase", async () => {
    const res = await decorateAndEnforce(account({ statisticsPayload: shortHold }), order);
    expect(res.status).toBe("Active");
    expect(res.ruleChecks.find((c) => c.id === "minimum-holding-time")?.status).toBe("passed");
    expect(notifications).toEqual([]);
  });

  it("ignores a still-open trade reported with close_time = open_time (0s)", async () => {
    const openTrade = { trades: [{ ticket: "403655375", symbol: "GBPUSD", open_time: `${day}T05:50:57Z`, close_time: `${day}T05:50:57Z`, net_profit: -17.5 }] };
    const res = await decorateAndEnforce(account({ ...funded, statisticsPayload: openTrade }), order);
    expect(res.status).toBe("Active");
    expect(res.ruleChecks.find((c) => c.id === "minimum-holding-time")?.status).toBe("passed");
  });

  it("never touches passed accounts", async () => {
    const res = await decorateAndEnforce(account({ ...funded, status: "Passed", statisticsPayload: shortHold }), order);
    expect(res.status).toBe("Passed");
    expect(updates).toEqual([]);
  });
});

describe("auto-pass on profit target", () => {
  beforeEach(() => {
    audits.length = 0;
    rows.clear();
    updates.length = 0;
    notifications.length = 0;
  });
  const flexOrder: DBOrder = { ...order, id: "ord-1", planId: "pp-flex-25k", status: "Active" };
  const flex = (over: Partial<DBAccount> = {}) => account({ balance: 26737.16, equity: 26737.16, profitTarget: 1000, ...over });

  it("passes a Flex Phase 1 account that hit its target and emails the activation fee", async () => {
    const res = await decorateAndEnforce(flex(), flexOrder);
    expect(res.status).toBe("Passed");
    expect(rows.get("acc-1")?.["status"]).toBe("Passed");
    expect(audits).toEqual(["account_auto_pass"]);
  });

  it("waits while a position is still open", async () => {
    const res = await decorateAndEnforce(flex({ equity: 26500 }), flexOrder);
    expect(res.status).toBe("Active");
    expect(notifications).toEqual([]);
  });

  it("passes only once when two requests race", async () => {
    const a = flex();
    await Promise.all([decorateAndEnforce(a, flexOrder), decorateAndEnforce(a, flexOrder)]);
    expect(audits).toEqual(["account_auto_pass"]);
  });

  it("never auto-passes a funded account", async () => {
    const res = await decorateAndEnforce(flex({ ...funded, status: "Funded" }), flexOrder);
    expect(res.status).toBe("Funded");
  });
});

describe("profit target before minimum Winning Days", () => {
  beforeEach(() => {
    audits.length = 0;
    rows.clear();
    updates.length = 0;
    notifications.length = 0;
  });
  // One closed trade per weekday, oldest first, ending on `day`.
  const history = (profits: number[]) => {
    const d = new Date(recent);
    const dates: string[] = [];
    while (dates.length < profits.length) {
      if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) dates.unshift(d.toISOString().slice(0, 10));
      d.setUTCDate(d.getUTCDate() - 1);
    }
    return profits.map((net_profit, i) => ({ ticket: `T${i + 1}`, symbol: "EURUSD", volume: 1, open_time: `${dates[i]}T10:00:00Z`, close_time: `${dates[i]}T10:30:00Z`, net_profit }));
  };
  const run = (profits: number[], over: Partial<DBAccount> = {}, extra = {}) => {
    const balance = 100000 + profits.reduce((x, p) => x + p, 0);
    return decorateAndEnforce(account({ balance, equity: balance, statisticsPayload: { trades: history(profits), ...extra }, ...over }), { ...order, status: "Active" });
  };

  it("fails the account and names the trade that hit the target", async () => {
    const res = await run([6500, 600]);
    expect(res.status).toBe("Failed");
    expect(res.breachReason).toContain("only 1 of 3");
    expect(res.breachReason).toContain("#T1");
    expect(notifications).toEqual(["Challenge failed"]);
  });

  it("still fails when the days are completed after the target was hit", async () => {
    expect((await run([6500, 600, 600])).status).toBe("Failed");
  });

  it("still fails when profit later drops back below the target", async () => {
    expect((await run([6500, -1000])).status).toBe("Failed");
  });

  it("passes when the target is hit on the last required Winning Day", async () => {
    expect((await run([2000, 2000, 2500])).status).toBe("Passed");
  });

  it("leaves an account below its target alone", async () => {
    expect((await run([5000])).status).toBe("Active");
  });

  it("applies to Phase 2", async () => {
    expect((await run([5500], { phase: "Phase 2 (Verification)", profitTarget: 5000 })).status).toBe("Failed");
  });

  it("does not fail on an incomplete trade history", async () => {
    const res = await run([600], { balance: 107000, equity: 107000 });
    expect(res.status).toBe("Active");
    expect(res.ruleChecks.find((c) => c.id === "early-profit-target")?.status).toBe("warning");
  });

  it("respects an admin waiver and passes once the days are done", async () => {
    const waived = { _waivedBreaches: ["early-profit-target"] };
    expect((await run([6500], {}, waived)).status).toBe("Active");
    expect((await run([6500, 600, 600], {}, waived)).status).toBe("Passed");
  });
});

describe("admin recheck", () => {
  beforeEach(() => {
    rows.clear();
    updates.length = 0;
    notifications.length = 0;
  });

  it("reactivates a failed account whose trades no longer breach any rule", async () => {
    account({ status: "Failed", statisticsPayload: { trades: [{ ticket: "1", symbol: "EURUSD", volume: 1, open_time: `${day}T10:00:00Z`, close_time: `${day}T10:30:00Z`, net_profit: 50 }], breachReason: "glitch", ruleBreach: { rules: ["minimum-holding-time"] } } });
    const res = await recheck("acc-1");
    expect(res.reactivated).toBe(true);
    expect(rows.get("acc-1")?.["status"]).toBe("Active");
    expect((rows.get("acc-1")?.["statisticsPayload"] as Record<string, unknown>)["breachReason"]).toBeUndefined();
    expect(updates.find((u) => u.table === "orders")?.patch["status"]).toBe("Active");
    expect(notifications).toEqual(["Account reactivated"]);
  });

  it("keeps a genuinely breached account failed and says why", async () => {
    account({ ...funded, status: "Failed", statisticsPayload: { ...shortHold, breachReason: "old" } });
    const res = await recheck("acc-1");
    expect(res.reactivated).toBe(false);
    expect(res.message).toContain("Trade #2");
    expect(rows.get("acc-1")?.["status"]).toBe("Failed");
    expect(notifications).toEqual([]);
  });
});
