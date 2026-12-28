import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Gift } from "lucide-react";
import { propApi } from "@/lib/propApi";
import { bogoHeadline, isLive, isPublic } from "@/lib/offers";
import { sizeLabel } from "@/lib/portal";

export type Promo = {
  bogo: { headline: string; sizes: number[] } | undefined;
  coupon: { code: string; off: number } | undefined;
  /** Earliest real end date of the offers shown. */
  endsAt: number | undefined;
};
let promoRequest: Promise<Promo | null> | null = null;

/** Current public promo from live CRM offers/coupons (fetched once per page); null when there is none. */
export function usePromo() {
  const [promo, setPromo] = useState<Promo | null>(null);
  useEffect(() => {
    promoRequest ??= Promise.all([
      propApi.catalog.offers().then((r) => r.offers).catch(() => []),
      propApi.catalog.coupons().then((r) => r.coupons ?? []).catch(() => []),
    ]).then(([offers, coupons]) => {
      const bogos = offers.filter((o) => o.type === "bogo" && isLive(o) && isPublic(o));
      const bogo = bogos[0];
      const coupon = coupons.filter((c) => c.status === "active" && !c.isExpired).sort((a, b) => b.discountPercent - a.discountPercent)[0];
      if (!bogo && !coupon) return null;
      const ends = [...bogos.map((o) => o.expiresAt), coupon?.expiresAt].filter((d): d is string => !!d).map((d) => new Date(d).getTime());
      return {
        bogo: bogo && { headline: bogoHeadline(bogos), sizes: (bogo.accountSizes ?? []).map(Number).sort((a, b) => a - b) },
        coupon: coupon && { code: coupon.code, off: coupon.discountPercent },
        endsAt: ends.length ? Math.min(...ends) : undefined,
      };
    });
    promoRequest.then(setPromo);
  }, []);
  return promo;
}

/** Days / hours / minutes / seconds left until a real offer end date. */
function Countdown({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.floor((endsAt - now) / 1000);
  if (s <= 0) return <span />;
  const parts = [[Math.floor(s / 86400), "d"], [Math.floor((s % 86400) / 3600), "h"], [Math.floor((s % 3600) / 60), "m"], [s % 60, "s"]] as const;
  return (
    <p className="flex items-center gap-1.5 text-sm">
      <span className="mr-1 text-muted-foreground">Ends in</span>
      {parts.map(([n, unit]) => <span key={unit} className="min-w-10 rounded-md bg-primary/20 px-1.5 py-1 text-center font-semibold tabular-nums">{n}{unit}</span>)}
    </p>
  );
}

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return (
    <button type="button" onClick={copy} aria-label={`Copy code ${code}`} className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-background px-3 py-1.5 text-sm font-semibold transition hover:border-white/35">
      <span><span className="hidden sm:inline">Code: </span>{code}</span>{copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
    </button>
  );
}

/** Live offer card in the hero: buy-one-get-one, coupon and countdown, all from the CRM. */
export function OfferCard({ promo }: { promo: Promo }) {
  const { bogo, coupon, endsAt } = promo;
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-primary/40 bg-card p-5 text-left shadow-[0_30px_80px_-30px_var(--primary)] sm:p-7">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        {bogo && (
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold text-primary-foreground"><Gift className="h-6 w-6" /></span>
            <div>
              <p className="font-display text-2xl leading-tight font-bold sm:text-3xl">{bogo.headline}</p>
              <p className="mt-1 text-sm text-muted-foreground">{bogo.sizes.length ? `On ${bogo.sizes.map(sizeLabel).join(", ")} accounts` : "On every account size"}</p>
            </div>
          </div>
        )}
        {coupon && (
          <div className="flex items-center justify-between gap-3 sm:block sm:space-y-2.5 sm:text-right">
            <p className="font-display text-4xl leading-none font-bold whitespace-nowrap text-profit sm:text-5xl">{coupon.off}% off</p>
            <CopyCode code={coupon.code} />
          </div>
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
        {endsAt ? <Countdown endsAt={endsAt} /> : <span />}
        <a href="#challenges" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3 font-semibold text-primary-foreground shadow-gold transition hover:brightness-110 sm:w-auto">
          Claim offer<ArrowRight className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
