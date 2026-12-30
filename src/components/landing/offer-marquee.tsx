import { useState } from "react";
import { Check, Gift, Tag } from "lucide-react";
import { PLAN_TYPE, type Model } from "@/components/plan-picker";
import { useTickerData } from "@/components/portal/OffersTicker";
import { newYearSale } from "@/lib/new-year";
import { comboPriceOf } from "@/lib/offers";
import { fmtDate, price, sizeLabel } from "@/lib/portal";
import type { Coupon, Offer } from "@/lib/propApi";
import { assurances } from "@/lib/site-data";

/** Customer wording for an offer (CRM names such as "bullbogo" are internal). */
function offerText(o: Offer): [title: string, detail: string] {
  if (o.type === "bogo") {
    const sizes = [...(o.accountSizes ?? [])].map(Number).sort((a, b) => a - b);
    const programs = (o.models ?? []).map((x) => PLAN_TYPE[x as Model] ?? x).join(", ");
    return [
      `Buy ${o.buyQuantity || 1}, get ${o.freeQuantity || 1} free`,
      `on ${programs ? `${programs}: ` : ""}${sizes.length ? `${sizes.map(sizeLabel).join(", ")} accounts` : "every account size"}`,
    ];
  }
  if (o.type === "combo") return [o.name, `both for ${price(comboPriceOf(o))}`];
  return [o.name, o.description ?? ""];
}

const ends = (date?: string) => (date ? `ends ${fmtDate(date)}` : "");

/** Moving strip at the very top of the landing page: live offers and coupon codes from the CRM. */
export function OfferMarquee() {
  const { offers, coupons } = useTickerData();
  const [copied, setCopied] = useState("");

  const copy = (c: Coupon) => {
    void navigator.clipboard?.writeText(c.code).then(() => {
      setCopied(c.code);
      setTimeout(() => setCopied(""), 1500);
    }).catch(() => {});
  };

  const sale = newYearSale(offers, coupons);
  const items = (hidden: boolean) => {
    const tabIndex = hidden ? -1 : undefined;
    // Until the offers arrive (or when there are none) the strip shows our standing promises, so the page never jumps.
    if (!offers.length && !coupons.length) {
      return assurances.map((a) => <span key={a} className="et-offer"><Check aria-hidden /><b>{a}</b></span>);
    }
    return (
      <>
        {sale && <span className="et-offer"><span className="ny-chip">New Year Sale {sale.year}</span></span>}
        {coupons.map((c) => (
          <span key={c.code} className="et-offer">
            <Tag aria-hidden />
            <b>{c.discountPercent}% off</b> with code
            <button type="button" tabIndex={tabIndex} onClick={() => copy(c)} aria-label={`Copy code ${c.code}`}>
              {copied === c.code ? "Copied" : c.code}
            </button>
            {ends(c.expiresAt)}
          </span>
        ))}
        {offers.map((o) => {
          const [title, detail] = offerText(o);
          return (
            <a key={o.id} href="#challenges" tabIndex={tabIndex} className="et-offer">
              <Gift aria-hidden />
              <b>{title}</b> {detail}
            </a>
          );
        })}
      </>
    );
  };

  const count = offers.length + coupons.length || assurances.length;
  // An even number of copies, wide enough for any screen: the strip moves by half its width and starts over.
  const copies = Math.max(2, Math.ceil(10 / count) * 2);
  return (
    <div className="et-offers" role="region" aria-label="Current offers">
      <div className="marquee" style={{ ["--marquee-duration" as string]: `${count * copies * 5}s` }}>
        {Array.from({ length: copies }, (_, i) => (
          <div key={i} aria-hidden={i > 0 || undefined} className="et-offers-copy">{items(i > 0)}</div>
        ))}
      </div>
    </div>
  );
}
