/** Coins offered at checkout. The crypto gateway refuses payments below a minimum that differs per coin. */
export type CryptoCoin = { id: string; name: string; network: string; /** USD minimum used until the live one is known. */ fallbackMin: number };

/** NOWPayments currency codes, cheapest and most used networks first. */
export const CRYPTO_COINS: CryptoCoin[] = [
  { id: "usdtbsc", name: "USDT", network: "BEP20", fallbackMin: 1 },
  { id: "usdttrc20", name: "USDT", network: "TRC20", fallbackMin: 14 },
  { id: "usdtmatic", name: "USDT", network: "Polygon", fallbackMin: 4 },
  { id: "ltc", name: "LTC", network: "Litecoin", fallbackMin: 4 },
  { id: "trx", name: "TRX", network: "Tron", fallbackMin: 4 },
  { id: "sol", name: "SOL", network: "Solana", fallbackMin: 4 },
  { id: "btc", name: "BTC", network: "Bitcoin", fallbackMin: 4 },
  { id: "eth", name: "ETH", network: "Ethereum", fallbackMin: 4 },
];

/** Live USD minimum per coin id; null when the gateway did not answer for that coin. */
export type CoinMins = Record<string, number | null>;

/** Smallest whole-dollar order this coin can pay, with 5% headroom because the gateway's minimum moves. */
export function coinMin(coin: CryptoCoin, mins: CoinMins = {}) {
  const live = mins[coin.id];
  return live == null ? coin.fallbackMin : Math.ceil(live * 1.05);
}

export const coinAccepts = (coin: CryptoCoin, amount: number, mins?: CoinMins) => amount >= coinMin(coin, mins);

/** "Any other coin": the buyer picks on the gateway's own page. */
export const OTHER_COIN = "other";

/** The picked coin, or the first one that can pay this amount. */
export function usableCoin(picked: string, amount: number, mins?: CoinMins): string {
  if (picked === OTHER_COIN) return picked;
  const usable = CRYPTO_COINS.filter((c) => coinAccepts(c, amount, mins));
  return (usable.find((c) => c.id === picked) ?? usable[0])?.id ?? OTHER_COIN;
}
