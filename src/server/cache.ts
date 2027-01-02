/**
 * Read cache for public catalog data (prices, coupons, offers).
 * Two layers: this server instance's memory, then Redis shared by all instances
 * (over REST, because Cloudflare Workers cannot keep Redis connections).
 * Never cache per-user data or anything money depends on: checkout reads the database directly.
 */
import { env } from "./env";

const REDIS_TTL = 300; // seconds; admin edits clear the key right away
/** With Redis, memory only absorbs bursts, so other instances see an admin edit within this time. */
const MEMORY_MS = 15_000;
/** How long Redis may take before the database is asked as well; the first answer wins. */
const HEAD_START_MS = 100;
const PREFIX = "b4x:";

const memory = new Map<string, { value: unknown; until: number }>();
const loading = new Map<string, Promise<unknown>>();

/** Runs one Redis command. Redis problems never break a page: the caller falls back to the database. */
async function redis(...command: (string | number)[]): Promise<unknown> {
  return redisWithin(500, ...command);
}

async function redisWithin(ms: number, ...command: (string | number)[]): Promise<unknown> {
  const { url, token } = env.redis;
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(ms),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return ((await res.json()) as { result?: unknown }).result ?? null;
  } catch (e) {
    console.error("[cache] Redis:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function loadAndStore<T>(key: string, load: () => Promise<T>): Promise<T> {
  const value = await load();
  await redis("SET", PREFIX + key, JSON.stringify(value), "EX", REDIS_TTL);
  return value;
}

/** Redis first; when it is slow the database is asked too, so a far-away Redis never holds a page back. */
async function readThrough<T>(key: string, load: () => Promise<T>): Promise<T> {
  let missed = false;
  const stored = redis("GET", PREFIX + key).then((v) => {
    try {
      if (typeof v === "string") return { value: JSON.parse(v) as T };
    } catch {
      /* damaged entry: load it again */
    }
    missed = true;
    return null;
  });
  const slow = new Promise<"slow">((done) => setTimeout(() => done("slow"), HEAD_START_MS));
  const first = await Promise.race([stored, slow]);
  if (first && first !== "slow") return first.value;
  if (!first) return loadAndStore(key, load);

  const loaded = load().then((value) => ({ value }));
  const winner = await Promise.race([loaded, stored.then((hit) => hit ?? loaded)]);
  // Redis answered that it has nothing: fill it for the next visitors.
  if (missed) await redis("SET", PREFIX + key, JSON.stringify(winner.value), "EX", REDIS_TTL);
  return winner.value;
}

/** Returns the cached value, or loads and stores it. `fresh` skips both layers (admin pages) and refills them. */
export async function cached<T>(key: string, load: () => Promise<T>, fresh = false): Promise<T> {
  const hit = memory.get(key);
  if (!fresh && hit && hit.until > Date.now()) return hit.value as T;

  const run = async () => {
    const value = fresh ? await loadAndStore(key, load) : await readThrough(key, load);
    memory.set(key, { value, until: Date.now() + MEMORY_MS });
    return value;
  };
  if (fresh) return run();

  // Visitors arriving together share one lookup.
  const pending = loading.get(key) as Promise<T> | undefined;
  if (pending) return pending;
  const p = run().finally(() => loading.delete(key));
  loading.set(key, p);
  return p;
}

/* ---- Kept values: no expiry, for data that can't be loaded again later (past news weeks, see news.ts). ---- */

/** null for a key that is missing or could not be read. */
export async function readKept<T>(keys: string[]): Promise<(T | null)[]> {
  const found = keys.length ? await redisWithin(4000, "MGET", ...keys.map((k) => PREFIX + k)) : [];
  return keys.map((_, i) => {
    const v = Array.isArray(found) ? found[i] : null;
    try {
      return typeof v === "string" ? (JSON.parse(v) as T) : null;
    } catch {
      return null;
    }
  });
}

export async function writeKept(key: string, value: unknown) {
  await redisWithin(4000, "SET", PREFIX + key, JSON.stringify(value));
}

/** Call after changing the data behind `key`. */
export async function uncache(key: string) {
  memory.delete(key);
  loading.delete(key);
  await redis("DEL", PREFIX + key);
}
