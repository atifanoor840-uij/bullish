import { beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({ redis: { url: "", token: "" } }));
vi.mock("@/server/env", () => ({ env: config }));

/** In-memory stand-in for the Upstash REST API. */
const store = new Map<string, string>();
const redis = vi.fn(async (_url: string, init: { body: string }) => {
  const [cmd, key, value] = JSON.parse(init.body) as string[];
  if (cmd === "SET") store.set(key!, value!);
  if (cmd === "DEL") store.delete(key!);
  return new Response(JSON.stringify({ result: cmd === "GET" ? (store.get(key!) ?? null) : "OK" }));
});

async function instance() {
  vi.resetModules(); // a new server instance: empty memory, same Redis
  return import("@/server/cache");
}

describe("catalog cache", () => {
  beforeEach(() => {
    store.clear();
    redis.mockClear();
    vi.stubGlobal("fetch", redis);
    config.redis = { url: "https://redis.test", token: "t" };
  });

  it("loads once and shares the value between instances through Redis", async () => {
    const load = vi.fn(async () => [1]);
    const a = await instance();
    expect(await Promise.all([a.cached("k", load), a.cached("k", load)])).toEqual([[1], [1]]);
    const b = await instance();
    expect(await b.cached("k", load)).toEqual([1]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads again after an edit, and for the CRM", async () => {
    let n = 0;
    const load = async () => ++n;
    const { cached, uncache } = await instance();
    expect(await cached("k", load)).toBe(1);
    await uncache("k");
    expect(await cached("k", load)).toBe(2);
    expect(await cached("k", load, true)).toBe(3);
    expect(await cached("k", load)).toBe(3);
  });

  it("works without Redis and when Redis is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    redis.mockRejectedValueOnce(new Error("down")).mockRejectedValueOnce(new Error("down"));
    const a = await instance();
    expect(await a.cached("k", async () => "db")).toBe("db");
    config.redis = { url: "", token: "" };
    redis.mockClear();
    const b = await instance();
    expect(await b.cached("k", async () => "db")).toBe("db");
    expect(redis).not.toHaveBeenCalled();
  });

  it("does not wait for a slow Redis", async () => {
    redis.mockImplementationOnce(() => new Promise((done) => setTimeout(() => done(new Response("{}")), 2000)));
    const { cached } = await instance();
    const start = Date.now();
    expect(await cached("k", async () => "db")).toBe("db");
    expect(Date.now() - start).toBeLessThan(600);
  });
});
