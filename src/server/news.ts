/**
 * News-trading check: no trade may be opened or closed within 5 minutes before or after a
 * high-impact release (Funded stage and Instant accounts). Run by an admin from the account page.
 */
import { readKept, writeKept } from "./cache";
import type { Trade } from "./stats";

const FEED = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"; // Forex Factory's weekly export
/** Past official US releases: the last 90 days, free and without a key (100 requests a day). */
const USD_HISTORY = "https://fxmacrodata.com/api/v1/calendar/usd";
const WINDOW_MS = 5 * 60_000;
const DAY = 864e5;

export type NewsEvent = { title: string; currency: string; at: string };
/** One calendar week (Sunday to Saturday, New York). Only its high-impact events are kept. */
export type NewsWeek = {
  week: string;
  fetchedAt: string;
  events: NewsEvent[];
  /** Filled in afterwards from official USD releases: no other currencies, and no ISM or speeches. */
  usdOnly?: boolean;
};
export type NewsHit = { trade: Trade; action: "opened" | "closed"; event: NewsEvent };

/* ---------------- platform clock ---------------- */

const nyClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});
function nyOffset(utc: number) {
  const p = Object.fromEntries(nyClock.formatToParts(utc).map((x) => [x.type, Number(x.value)]));
  return (
    Date.UTC(p["year"]!, p["month"]! - 1, p["day"]!, p["hour"]!, p["minute"]!, p["second"]!) -
    Math.floor(utc / 1000) * 1000
  );
}
const AHEAD_OF_NY = 7 * 36e5;

/**
 * The statistics feed sends MT4/MT5 server time labelled as UTC ("...Z"). The brokers' servers run 7 hours
 * ahead of New York (their day starts at the 17:00 New York close), i.e. GMT+2, or GMT+3 in US summer time.
 */
export function platformToUtc(time: string): number {
  const ny = new Date(time).getTime() - AHEAD_OF_NY;
  return ny - nyOffset(ny + 5 * 36e5);
}
export const utcToPlatform = (utc: number) => new Date(utc + nyOffset(utc) + AHEAD_OF_NY);

/** Sunday (New York date) of the week a moment falls in. */
export function weekOf(utc: number): string {
  const ny = new Date(utc + nyOffset(utc));
  return new Date(ny.getTime() - ny.getUTCDay() * DAY).toISOString().slice(0, 10);
}

/* ---------------- calendar ---------------- */

const key = (week: string) => `news-week:${week}`;

/** Turns the feed into a stored week. Throws on anything unexpected, so a broken feed never counts as "no news". */
export function parseFeed(data: unknown, now = Date.now()): NewsWeek {
  const rows = Array.isArray(data)
    ? (data as { title?: string; country?: string; date?: string; impact?: string }[])
    : [];
  const first = rows.find((r) => Number.isFinite(new Date(r.date ?? "").getTime()));
  if (!first) throw new Error("The economic calendar is empty or has changed format.");
  const events = rows
    .filter((r) => r.impact === "High")
    .map((r) => ({
      title: String(r.title ?? ""),
      currency: String(r.country ?? "").toUpperCase(),
      at: new Date(r.date ?? "").toISOString(),
    }));
  return {
    week: weekOf(new Date(first.date!).getTime()),
    fetchedAt: new Date(now).toISOString(),
    events,
  };
}

let nextSave = 0;
/**
 * The feed only has the current week, so each week is kept for checking its trades later.
 * Called when the admin account list loads; does nothing if the week was saved in the last 6 hours.
 */
export async function keepCalendar(): Promise<void> {
  if (Date.now() < nextSave) return;
  nextSave = Date.now() + 30 * 60_000;
  const [saved] = await readKept<NewsWeek>([key(weekOf(Date.now()))]);
  if (saved && Date.now() - new Date(saved.fetchedAt).getTime() < 6 * 36e5) return;
  await fetchWeek().catch((e) =>
    console.error("[news] calendar:", e instanceof Error ? e.message : e),
  );
}

async function fetchWeek(): Promise<NewsWeek> {
  const res = await fetch(FEED, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`The economic calendar returned ${res.status}.`);
  const week = parseFeed(await res.json());
  await writeKept(key(week.week), week);
  return week;
}

type UsdRow = {
  announcement_datetime?: number;
  name?: string;
  event_importance?: string;
  time_announced?: boolean;
};
/** Builds the wanted past weeks from official USD releases. A week without any release is left out, not taken as quiet. */
export function parseUsdHistory(data: unknown, wanted: string[], now = Date.now()): NewsWeek[] {
  const feed = data as { data?: UsdRow[]; history_start_date?: string } | null;
  const rows = (Array.isArray(feed?.data) ? feed.data : []).filter((r) =>
    Number.isFinite(r.announcement_datetime),
  );
  return wanted
    .filter((week) => !feed?.history_start_date || week >= feed.history_start_date.slice(0, 10))
    .map((week) => ({
      week,
      rows: rows.filter((r) => weekOf(r.announcement_datetime! * 1000) === week),
    }))
    .filter((w) => w.rows.length)
    .map((w) => ({
      week: w.week,
      fetchedAt: new Date(now).toISOString(),
      usdOnly: true,
      events: w.rows
        // Without an announced time the row only has a date, so it can't prove a 5-minute window.
        .filter((r) => r.event_importance === "high" && r.time_announced === true)
        .map((r) => ({
          title: String(r.name ?? ""),
          currency: "USD",
          at: new Date(r.announcement_datetime! * 1000).toISOString(),
        })),
    }));
}

/** Loads past weeks that were never stored, and keeps them. */
async function fillHistory(missing: string[]): Promise<NewsWeek[]> {
  if (!missing.length) return [];
  const sorted = [...missing].sort();
  const end = new Date(new Date(sorted.at(-1)!).getTime() + 7 * DAY).toISOString().slice(0, 10);
  try {
    const res = await fetch(`${USD_HISTORY}?start_date=${sorted[0]}&end_date=${end}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`USD history returned ${res.status}`);
    const weeks = parseUsdHistory(await res.json(), sorted);
    await Promise.all(weeks.map((w) => writeKept(key(w.week), w)));
    return weeks;
  } catch (e) {
    console.error("[news] history:", e instanceof Error ? e.message : e);
    return [];
  }
}

/** Every week the given trades fall in: stored, filled in from history, or freshly downloaded for the current one. */
export async function calendarFor(trades: Trade[]): Promise<NewsWeek[]> {
  const current = weekOf(Date.now());
  const wanted = [
    ...new Set([current, ...trades.flatMap((t) => moments(t).map((m) => weekOf(m.utc)))]),
  ];
  const stored = (await readKept<NewsWeek>(wanted.map(key))).filter((w): w is NewsWeek => !!w);
  const missing = wanted.filter((w) => w < current && !stored.some((s) => s.week === w));
  const weeks = [...stored, ...(await fillHistory(missing))];
  const saved = weeks.find((w) => w.week === current);
  // The feed blocks frequent downloads; ten minutes old is fresh enough.
  if (saved && Date.now() - new Date(saved.fetchedAt).getTime() < 10 * 60_000) return weeks;
  const fresh = await fetchWeek().catch((e) => {
    console.error("[news] calendar:", e instanceof Error ? e.message : e);
    return null;
  });
  return fresh ? [...weeks.filter((w) => w.week !== fresh.week), fresh] : weeks;
}

/* ---------------- the check ---------------- */

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "NZD", "CAD", "CHF", "CNY"];
const INDICES: [RegExp, string][] = [
  [/^(GER|DE\d|DAX|EU50|EUSTX|STOXX|ESTX|FRA|FR40|CAC|ESP|ES35|IT40|NETH|NL25)/, "EUR"],
  [/^(UK|FTSE)/, "GBP"],
  [/^(JP|JAP|NIK)/, "JPY"],
  [/^(AU\d|AUS)/, "AUD"],
  [/^(CN|CHINA|HK)/, "CNY"],
  [/^(SWI|CH20|SMI)/, "CHF"],
  [/^CA60/, "CAD"],
];
/** Currencies whose news moves a symbol. Metals, oil, crypto and US indices follow USD. */
export function currenciesOf(symbol: string): string[] {
  const s = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const pair = [s.slice(0, 3), s.slice(3, 6)].filter((c) => CURRENCIES.includes(c));
  if (/^(XAU|XAG|GOLD|SILVER)/.test(s)) return [...new Set(["USD", ...pair])];
  if (pair.length) return [...new Set(pair)];
  return [INDICES.find(([re]) => re.test(s))?.[1] ?? "USD"];
}

/** A trade's open, and its close once it is really closed, as UTC. */
function moments(t: Trade): { action: "opened" | "closed"; utc: number }[] {
  return [
    { action: "opened" as const, utc: platformToUtcSafe(t.open_time) },
    ...(t.closed ? [{ action: "closed" as const, utc: platformToUtcSafe(t.close_time) }] : []),
  ].filter((m) => Number.isFinite(m.utc));
}
const platformToUtcSafe = (time: string) =>
  Number.isFinite(new Date(time).getTime()) ? platformToUtc(time) : NaN;

/**
 * hits: trades inside a news window. unchecked: no calendar for the trade's week or currencies.
 * limited: clean, but only compared with official USD releases.
 */
export function newsViolations(
  trades: Trade[],
  weeks: NewsWeek[],
): { hits: NewsHit[]; unchecked: Trade[]; limited: Trade[] } {
  // A week saved before it ended still lists its whole schedule, so a stored week covers all of its days.
  const byWeek = new Map(weeks.map((w) => [w.week, w]));
  const hits: NewsHit[] = [];
  const unchecked: Trade[] = [];
  const limited: Trade[] = [];
  for (const t of trades) {
    const at = moments(t).map((m) => ({ ...m, week: byWeek.get(weekOf(m.utc)) }));
    const currencies = currenciesOf(t.symbol);
    const isHit = (e: NewsEvent, utc: number) =>
      (e.currency === "ALL" || currencies.includes(e.currency)) &&
      Math.abs(new Date(e.at).getTime() - utc) <= WINDOW_MS;
    const hit = at
      .map((m) => ({ action: m.action, event: m.week?.events.find((e) => isHit(e, m.utc)) }))
      .find((m) => m.event);
    const onlyUsd = currencies.every((c) => c === "USD");
    if (hit) hits.push({ trade: t, action: hit.action, event: hit.event! });
    else if (!at.length || at.some((m) => !m.week || (m.week.usdOnly && !onlyUsd)))
      unchecked.push(t);
    else if (at.some((m) => m.week?.usdOnly)) limited.push(t);
  }
  return { hits, unchecked, limited };
}

/** "opened 15:32, USD CPI m/m at 15:30": platform time, as the trader sees it in MT4/MT5. */
export function describeHit(h: NewsHit): string {
  const time = h.action === "opened" ? h.trade.open_time : h.trade.close_time;
  return `${h.action} ${new Date(time).toISOString().slice(0, 16).replace("T", " ")}, ${h.event.currency} ${h.event.title} at ${utcToPlatform(new Date(h.event.at).getTime()).toISOString().slice(11, 16)}`;
}
