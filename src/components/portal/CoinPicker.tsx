import { useEffect, useState } from "react";
import { cx } from "@/components/portal/ui";
import { CRYPTO_COINS, OTHER_COIN, coinAccepts, coinMin, usableCoin, type CoinMins } from "@/lib/cryptoCoins";
import { propApi } from "@/lib/propApi";

/** The coin to pay `amount` with. Coins that cannot pay it are never selected. */
export function useCoin(amount: number) {
  const [picked, setPicked] = useState(CRYPTO_COINS[0]!.id);
  const [mins, setMins] = useState<CoinMins>({});
  useEffect(() => {
    let on = true;
    propApi.catalog.coinMins().then((r) => on && setMins(r.mins)).catch(() => {});
    return () => { on = false; };
  }, []);
  return { coin: usableCoin(picked, amount, mins), setCoin: setPicked, mins, amount };
}

export function CoinPicker({ coin, setCoin, mins, amount }: ReturnType<typeof useCoin>) {
  const options = [
    ...CRYPTO_COINS.map((c) => {
      const ok = coinAccepts(c, amount, mins);
      return { id: c.id, name: c.name, sub: ok ? c.network : `${c.network} · min $${coinMin(c, mins)}`, ok };
    }),
    { id: OTHER_COIN, name: "Other", sub: "More coins", ok: true },
  ];
  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">Pay with</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Coin and network">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === coin}
            disabled={!o.ok}
            onClick={() => setCoin(o.id)}
            className={cx(
              "min-h-12 rounded-lg border px-2 py-1.5 text-center transition disabled:cursor-not-allowed disabled:opacity-50",
              o.id === coin ? "border-primary bg-primary/10" : "border-white/10 bg-background hover:border-white/25",
            )}
          >
            <span className="block text-sm leading-5 font-semibold">{o.name}</span>
            <span className="block text-[11px] leading-snug text-muted-foreground">{o.sub}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Send the full amount shown on the next page. If your exchange takes a withdrawal fee, add it on top.</p>
    </div>
  );
}
