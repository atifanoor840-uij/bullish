import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DBAccount, DBOrder } from "@/server/types";
import type { NewsWeek } from "@/server/news";

let acc: Record<string, unknown>;
let order: DBOrder;
const notifications: string[] = [];
const kept = new Map<string, unknown>();

vi.mock("@/server/cache", async (orig) => ({
  ...(await orig<typeof import("@/server/cache")>()),
  readKept: async (keys: string[]) => keys.map((k) => kept.get(k) ?? null),
  writeKept: async (k: string, v: unknown) => void kept.set(k, v),
}));
vi.mock("@/server/db", () => ({
  eq: (v: unknown) => `eq.${v}`,
  neq: (v: unknown) => `neq.${v}`,
  inList: (v: unknown[]) => `in.(${v})`,
  db: {
    one: async (t: string) =>
      t === "trading_accounts" ? { ...acc } : t === "orders" ? order : null,
    select: async () => [],
    insert: async (_t: string, r: unknown) => [r],
    update: async (t: string, f: Record<string, string>, patch: Record<string, unknown>) => {
      if (t !== "trading_accounts" || (f["status"] && f["status"] !== `eq.${acc["status"]}`))
        return [];
      Object.assign(acc, patch);
      return [{ ...acc }];
    },
  },
}));
vi.mock("@/server/core", async (orig) => ({
  ...(await orig<typeof import("@/server/core")>()),
  notify: async (_u: string, title: string) => void notifications.push(title),
  audit: async () => {},
}));
vi.mock("@/server/http", async (orig) => ({
  ...(await orig<typeof import("@/server/http")>()),
  requireAdmin: async () => ({ id: "admin-1", name: "Admin" }),
}));

const { checkNews, recheckAccount } = await import("@/server/handlers/accounts");
const {
  currenciesOf,
  newsViolations,
  parseFeed,
  parseUsdHistory,
  platformToUtc,
  utcToPlatform,
  weekOf,
} = await import("@/server/news");
const ctx = () =>
  ({
    req: new Request("http://x", { method: "POST", body: JSON.stringify({ accountId: "a1" }) }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) as any;

const trade = (open: string, close: string, symbol = "XAUUSD", ticket = "9") => ({
  ticket,
  symbol,
  volume: 1,
  open_time: open,
  close_time: close,
  net_profit: 10,
  profit: 10,
  closed: close > open,
});
// Thursday 10 Dec 2026, 13:30 UTC = 15:30 on the platform
const week: NewsWeek = {
  week: "2026-12-06",
  fetchedAt: "2026-12-10T00:00:00Z",
  events: [{ title: "CPI m/m", currency: "USD", at: "2026-12-10T13:30:00.000Z" }],
};

describe("platform clock", () => {
  it("converts server time in winter, summer and the weeks around the US clock change", () => {
    expect(new Date(platformToUtc("2026-12-10T15:30:00.000Z")).toISOString()).toBe(
      "2026-12-10T13:30:00.000Z",
    );
    expect(new Date(platformToUtc("2026-07-10T15:30:00.000Z")).toISOString()).toBe(
      "2026-07-10T12:30:00.000Z",
    );
    expect(new Date(platformToUtc("2026-10-28T15:30:00.000Z")).toISOString()).toBe(
      "2026-10-28T12:30:00.000Z",
    );
    expect(new Date(platformToUtc("2026-11-02T00:30:00.000Z")).toISOString()).toBe(
      "2026-11-01T22:30:00.000Z",
    );
    expect(utcToPlatform(Date.parse("2026-12-10T13:30:00Z")).toISOString()).toBe(
      "2026-12-10T15:30:00.000Z",
    );
  });
});

describe("newsViolations", () => {
  const run = (...t: ReturnType<typeof trade>[]) => newsViolations(t, [week]);
  it("includes exactly 5 minutes on both sides and nothing beyond", () => {
    expect(run(trade("2026-12-10T15:25:00Z", "2026-12-10T16:30:00Z")).hits).toHaveLength(1);
    expect(run(trade("2026-12-10T15:24:59Z", "2026-12-10T16:30:00Z")).hits).toHaveLength(0);
    expect(run(trade("2026-12-10T14:00:00Z", "2026-12-10T15:35:00Z")).hits[0]?.action).toBe(
      "closed",
    );
    expect(run(trade("2026-12-10T14:00:00Z", "2026-12-10T15:35:01Z")).hits).toHaveLength(0);
  });
  it("does not read platform time as UTC, and allows holding through news", () => {
    expect(run(trade("2026-12-10T13:30:00Z", "2026-12-10T14:30:00Z")).hits).toHaveLength(0);
    expect(run(trade("2026-12-10T15:00:00Z", "2026-12-10T16:00:00Z")).hits).toHaveLength(0);
  });
  it("only counts news for the symbol's currencies", () => {
    expect(run(trade("2026-12-10T15:30:00Z", "2026-12-10T16:30:00Z", "EURGBP")).hits).toHaveLength(
      0,
    );
    expect(currenciesOf("EURUSD+")).toEqual(["EUR", "USD"]);
    expect(currenciesOf("GER40.r")).toEqual(["EUR"]);
    expect(currenciesOf("NAS100")).toEqual(["USD"]);
    expect(currenciesOf("XAUEUR")).toEqual(["USD", "EUR"]);
  });
  it("reports trades from a week without a calendar as unchecked", () => {
    expect(run(trade("2026-11-10T15:30:00Z", "2026-11-10T16:30:00Z")).unchecked).toHaveLength(1);
  });
  it("rejects an empty or changed feed", () => {
    expect(() => parseFeed([])).toThrow();
    expect(() => parseFeed({ error: "x" })).toThrow();
    expect(
      parseFeed([
        { title: "CPI", country: "USD", date: "2026-12-10T08:30:00-05:00", impact: "High" },
        { title: "x", country: "USD", date: "2026-12-10T08:30:00-05:00", impact: "Low" },
      ]),
    ).toMatchObject({ week: "2026-12-06", events: [{ at: "2026-12-10T13:30:00.000Z" }] });
  });
});

describe("older weeks from official USD releases", () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  const feed = {
    history_start_date: "2026-10-04",
    data: [
      {
        announcement_datetime: at("2026-12-10T13:30:00Z"),
        name: "CPI",
        event_importance: "high",
        time_announced: true,
      },
      {
        announcement_datetime: at("2026-12-10T05:00:00Z"),
        name: "Auction",
        event_importance: "high",
        time_announced: false,
      },
      {
        announcement_datetime: at("2026-12-09T15:00:00Z"),
        name: "Minor",
        event_importance: "low",
        time_announced: true,
      },
    ],
  };
  const weeks = parseUsdHistory(feed, ["2026-09-27", "2026-11-29", "2026-12-06"]);

  it("keeps only timed high-impact releases and never invents a quiet week", () => {
    expect(weeks).toHaveLength(1);
    expect(weeks[0]).toMatchObject({
      week: "2026-12-06",
      usdOnly: true,
      events: [{ title: "CPI" }],
    });
    expect(parseUsdHistory({ error: "x" }, ["2026-12-06"])).toEqual([]);
  });
  it("finds violations, and marks clean trades as limited or unchecked", () => {
    const hit = trade("2026-12-10T15:31:00Z", "2026-12-10T16:30:00Z", "EURUSD");
    const gold = trade("2026-12-10T10:00:00Z", "2026-12-10T11:00:00Z");
    const euro = trade("2026-12-10T10:00:00Z", "2026-12-10T11:00:00Z", "EURUSD");
    const r = newsViolations([hit, gold, euro], weeks);
    expect(r.hits.map((h) => h.trade)).toEqual([hit]);
    expect(r.limited).toEqual([gold]);
    expect(r.unchecked).toEqual([euro]);
  });
});

describe("check news button", () => {
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("no network in tests")));
    kept.set("news-week:2026-12-06", week);
    kept.set(`news-week:${weekOf(Date.now())}`, {
      week: weekOf(Date.now()),
      fetchedAt: new Date().toISOString(),
      events: [],
    });
    notifications.length = 0;
    order = {
      id: "o1",
      userId: "u1",
      planId: "pp-two-step-100k",
      status: "Live Active",
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    } as DBOrder;
    acc = {
      id: "a1",
      userId: "u1",
      orderId: "o1",
      status: "Funded",
      phase: "Funded (Live)",
      deliveryStatus: "delivered",
      balance: 100000,
      equity: 100000,
      totalPl: 0,
      todayPl: 0,
      profitTarget: 0,
      createdAt: "2026-12-01",
    } satisfies Partial<DBAccount>;
  });
  const bad = { trades: [trade("2026-12-10T15:31:00Z", "2026-12-10T16:30:00Z")] };
  const good = { trades: [trade("2026-12-10T11:00:00Z", "2026-12-10T12:00:00Z")] };

  it("fails the account, stores the trade and emails once", async () => {
    acc["statisticsPayload"] = bad;
    const r = await checkNews(ctx());
    expect(r.result).toBe("failed");
    expect(r.message).toContain("#9 (opened 2026-12-10 15:31, USD CPI m/m at 15:30)");
    expect(acc["status"]).toBe("Failed");
    expect(acc["statisticsPayload"]).toMatchObject({
      ruleBreach: { rules: ["news-trading"], trades: [{ ticket: "9" }] },
    });
    expect(notifications).toEqual(["Challenge failed"]);
  });
  it("a later recheck does not clear the news breach", async () => {
    acc["statisticsPayload"] = {
      ...good,
      breachReason: "news",
      ruleBreach: { rules: ["news-trading"] },
    };
    acc["status"] = "Failed";
    expect((await recheckAccount(ctx())).reactivated).toBe(false);
    expect(acc["status"]).toBe("Failed");
  });
  it("keeps a clean account running", async () => {
    acc["statisticsPayload"] = good;
    expect((await checkNews(ctx())).result).toBe("clean");
    expect(acc["status"]).toBe("Funded");
    expect(notifications).toEqual([]);
  });
  it("never calls uncovered trades clean", async () => {
    acc["statisticsPayload"] = { trades: [trade("2026-11-10T15:30:00Z", "2026-11-10T16:30:00Z")] };
    const r = await checkNews(ctx());
    expect(r.result).toBe("partial");
    expect(r.message).toContain("Nothing could be checked");
  });
  it("does not fail an account whose news breach was waived", async () => {
    acc["statisticsPayload"] = { ...bad, _waivedBreaches: ["news-trading"] };
    expect((await checkNews(ctx())).result).toBe("waived");
    expect(acc["status"]).toBe("Funded");
  });
  it("refuses challenge-phase accounts", async () => {
    Object.assign(acc, { status: "Active", phase: "Phase 1 (Evaluation)", statisticsPayload: bad });
    await expect(checkNews(ctx())).rejects.toThrow("allowed in the challenge phase");
  });
});
