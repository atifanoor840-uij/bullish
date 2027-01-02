import { beforeEach, expect, it, vi } from "vitest";

const calls: { table: string; filter: Record<string, string>; select?: string | undefined }[] = [];
const orders = Array.from({ length: 300 }, (_, i) => ({ id: `o-${i}`, userId: "u1", planId: `pp-${i % 3}`, status: "Active", gatewayRef: "" }));
const account = {
  id: "a1", userId: "u1", orderId: "o-0", platform: "MT5", login: "1", server: "s", balance: 5000, equity: 5000, todayPl: 0, totalPl: 0,
  profitTarget: 300, status: "Failed", phase: "Phase 1 (Evaluation)", deliveryStatus: "delivered", createdAt: "2026-01-01T00:00:00Z",
};

vi.mock("@/server/news", () => ({ keepCalendar: async () => {} })); // would download the real calendar
vi.mock("@/server/db", async (orig) => {
  const real = await orig<typeof import("@/server/db")>();
  const one = async (table: string, filter: Record<string, string>) => {
    calls.push({ table, filter });
    return table === "trading_accounts" ? { ...account, statisticsPayload: { trades: [] } } : table === "orders" ? orders[0] : null;
  };
  const select = async (table: string, filter: Record<string, string> = {}, opts?: { select?: string }) => {
    calls.push({ table, filter, select: opts?.select });
    if (table === "orders") return orders;
    if (table === "pricing_plans") return [0, 1, 2].map((i) => ({ id: `pp-${i}`, model: "One Step", size: 5000 * (i + 1), price: 50 }));
    if (table === "users") return [{ id: "u1", name: "Ali", email: "a@x.test" }];
    if (table === "trading_accounts") return filter["status"]?.startsWith("not.") ? [account] : [];
    return [];
  };
  return { ...real, db: { ...real.db, one, select } };
});

const { listOrders } = await import("@/server/handlers/orders");
const { listAccounts } = await import("@/server/handlers/accounts");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ctx = (role: string, search = "") => ({ url: new URL(`http://x/api${search}`), user: { id: "u1", role, status: "active" }, cookies: [] }) as any;

beforeEach(() => void (calls.length = 0));

it("resolves the plans of a whole order list in one request, not one per order", async () => {
  const { orders: out } = await listOrders(ctx("admin"));
  expect(out).toHaveLength(300);
  expect(out[1]).toMatchObject({ planName: "One Step $10K", userName: "Ali" });
  expect(calls.filter((c) => c.table === "pricing_plans")).toHaveLength(1);
});

it("lists accounts for staff without the trade history", async () => {
  const { accounts } = (await listAccounts(ctx("admin"))) as { accounts: Record<string, unknown>[] };
  expect(accounts[0]).toMatchObject({ id: "a1", size: 5000, userName: "Ali" });
  expect(accounts[0]).not.toHaveProperty("statisticsPayload");
  expect(calls.find((c) => c.filter["status"]?.startsWith("not."))?.select).not.toContain("statisticsPayload");
});

it("returns one account in full to staff, but ignores ?id= from a trader", async () => {
  const full = (await listAccounts(ctx("support", "?id=a1"))) as { account: Record<string, unknown> };
  expect(full.account).toHaveProperty("statisticsPayload");
  calls.length = 0;
  await listAccounts(ctx("trader", "?id=a1"));
  expect(calls[0]).toMatchObject({ table: "trading_accounts", filter: { userId: "eq.u1" } });
});
