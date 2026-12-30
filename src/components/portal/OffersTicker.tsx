import { useEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Gift, Tag } from "lucide-react";
import { propApi, type Coupon, type Offer } from "@/lib/propApi";
import { newYearSale } from "@/lib/new-year";
import { isLive, isPublic } from "@/lib/offers";

/** Event the buy page listens to so a clicked coupon applies without a reload. */
export const APPLY_COUPON_EVENT = "bullish:apply-coupon";
export const TICKER_HEIGHT = 36;

/** Loads live public offers + active coupons for the dashboard-wide ticker. */
export function useTickerData() {
  const [state, setState] = useState<{ offers: Offer[]; coupons: Coupon[] }>({ offers: [], coupons: [] });
  useEffect(() => {
    let alive = true;
    Promise.all([
      propApi.catalog.offers().catch(() => ({ offers: [] as Offer[] })),
      propApi.catalog.coupons().catch(() => ({ coupons: [] as Coupon[] })),
    ]).then(([o, c]) => {
      if (!alive) return;
      setState({
        offers: o.offers.filter((x) => isLive(x) && isPublic(x)),
        coupons: c.coupons.filter((x) => x.status === "active" && !x.isExpired),
      });
    });
    return () => { alive = false; };
  }, []);
  return state;
}

/** Full-width scrolling strip: every live offer and active coupon code. Clicking a code applies it on the buy page. */
export function OffersTicker({ offers, coupons }: { offers: Offer[]; coupons: Coupon[] }) {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [copied, setCopied] = useState("");
  const count = offers.length + coupons.length;
  if (!count) return null;
  const sale = newYearSale(offers, coupons);

  const apply = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(""), 1500);
    if (path.replace(/\/+$/, "") === "/dashboard/new-challenge") window.dispatchEvent(new CustomEvent(APPLY_COUPON_EVENT, { detail: code }));
    else void navigate({ to: "/dashboard/new-challenge", search: { coupon: code } as never });
  };

  const items = (
    <>
      {sale && <span className="flex shrink-0 items-center px-6"><span className="ny-chip">New Year Sale {sale.year}</span></span>}
      {offers.map((o) => (
        <span key={`o-${o.id}`} className="flex shrink-0 items-center gap-2 px-6 text-[13px] font-semibold">
          <Gift className="h-4 w-4 text-amber-300" />
          <span>{o.name}</span>
          {o.description && <span className="font-normal text-white/70">— {o.description}</span>}
          <span className="ml-5 text-white/30">✦</span>
        </span>
      ))}
      {coupons.map((c) => (
        <span key={`c-${c.code}`} className="flex shrink-0 items-center gap-2 px-6 text-[13px] font-semibold">
          <Tag className="h-4 w-4 text-emerald-300" />
          <span>{c.discountPercent}% OFF — use code</span>
          <button
            type="button"
            onClick={() => apply(c.code)}
            title="Click to apply"
            className="rounded border border-dashed border-amber-300/70 bg-amber-300/10 px-2 py-px font-mono text-xs font-bold tracking-wider text-amber-200 transition hover:bg-amber-300/25"
          >
            {copied === c.code ? "APPLIED ✓" : c.code}
          </button>
          <span className="ml-5 text-white/30">✦</span>
        </span>
      ))}
    </>
  );
  // Repeat so the strip is always wider than the screen (marquee shifts by -50%).
  const reps = Math.max(2, Math.ceil(8 / count) * 2);
  return (
    <div
      className="offers-ticker fixed inset-x-0 top-0 z-40 flex items-center overflow-hidden border-b border-indigo-400/30 bg-gradient-to-r from-indigo-700 via-violet-700 to-indigo-700 text-white"
      style={{ height: TICKER_HEIGHT }}
    >
      {/* shrink-0 everywhere: otherwise flex squeezes each copy to the viewport width and the copies overlap. */}
      <div className="marquee shrink-0" style={{ ["--marquee-duration" as string]: `${Math.max(25, count * reps * 5)}s` }}>
        {Array.from({ length: reps }, (_, i) => <div key={i} className="flex shrink-0 whitespace-nowrap" aria-hidden={i > 0}>{items}</div>)}
      </div>
    </div>
  );
}
