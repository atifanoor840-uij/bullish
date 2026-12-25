import { CRYPTO_COINS, type CoinMins } from "../../lib/cryptoCoins";
import { cached } from "../cache";
import { env } from "../env";

async function loadMin(coin: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.nowpayments.io/v1/min-amount?currency_from=${coin}&fiat_equivalent=usd`, {
      headers: { "x-api-key": env.nowpayments.apiKey },
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { fiat_equivalent?: number };
    return res.ok && Number(data.fiat_equivalent) > 0 ? Number(data.fiat_equivalent) : null;
  } catch {
    return null; // the checkout then uses the coin's fallback minimum
  }
}

/** GET /crypto-coins: the smallest payment (USD) the gateway accepts right now, per coin. */
export async function listCoinMins() {
  const mins = await cached<CoinMins>("crypto-mins", async () =>
    Object.fromEntries(await Promise.all(CRYPTO_COINS.map(async (c) => [c.id, await loadMin(c.id)] as const))),
  );
  return { mins };
}
