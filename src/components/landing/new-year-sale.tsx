import { useState } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { useTimeLeft } from "@/components/portal/DealUrgency";
import { useCatalog } from "@/components/start/catalog";
import { timeParts } from "@/lib/deal";
import { newYearSale } from "@/lib/new-year";
import type { Coupon, Offer } from "@/lib/propApi";

/** New Year Sale banner built from the live CRM deals. Shows nothing out of season or when no deal is live. */
export function NewYearBanner({
  offers,
  coupons,
  place,
}: {
  offers: Offer[];
  coupons: Coupon[];
  place: "landing" | "dashboard";
}) {
  const [copied, setCopied] = useState(false);
  const [, refresh] = useState(0);
  const sale = newYearSale(offers, coupons);
  // When one deal runs out, render again with what is left.
  const left = useTimeLeft(sale?.ends?.at, () => refresh((n) => n + 1));
  if (!sale) return null;

  const { year, free, sizes, coupon, ends } = sale;
  const t = timeParts(left);
  const copy = () =>
    void navigator.clipboard
      ?.writeText(coupon!.code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  const query = coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : "";

  return (
    <section className="ny-sale" data-place={place} aria-labelledby="ny-title">
      <Firework className="ny-fw-1" />
      <Firework className="ny-fw-2" />
      <Firework className="ny-fw-3" />
      <div className="ny-in">
        <div className="ny-main">
          <h2 id="ny-title" className="ny-title">
            New Year Sale <span>{year}</span>
          </h2>
          <p className="ny-deal">{free ?? `${coupon!.discountPercent}% off your challenge`}</p>
          <p className="ny-note">
            {free &&
              (sizes ? `Free accounts on ${sizes} sizes. ` : "Free accounts on selected sizes. ")}
            Simulated accounts.
          </p>
        </div>
        <div className="ny-side">
          {coupon && (
            <p className="ny-code">
              {free ? `Plus ${coupon.discountPercent}% off` : "Use code"}
              <button type="button" onClick={copy} aria-label={`Copy code ${coupon.code}`}>
                {coupon.code}
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              </button>
              <span className="sr-only" role="status">
                {copied ? "Copied" : ""}
              </span>
            </p>
          )}
          {ends && left > 0 && (
            <p className="ny-time">
              {ends.what}{" "}
              <b>
                {t.days > 0 && `${t.days}d `}
                {String(t.hours).padStart(2, "0")}h {String(t.minutes).padStart(2, "0")}m{" "}
                {String(t.seconds).padStart(2, "0")}s
              </b>
            </p>
          )}
          <a
            className="ny-cta"
            href={`${place === "landing" ? "/pricing" : "/dashboard/new-challenge"}${query}`}
          >
            Choose my account <ArrowRight aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}

/** Landing page version: loads the deals itself. */
export function LandingNewYearSale() {
  const catalog = useCatalog();
  return (
    catalog && <NewYearBanner place="landing" offers={catalog.offers} coupons={catalog.coupons} />
  );
}

function Firework({ className }: { className: string }) {
  return (
    <svg className={`ny-fw ${className}`} viewBox="-50 -50 100 100" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <path d={i % 2 ? "M0 -16V-30" : "M0 -18V-42"} />
          <circle cy={i % 2 ? -36 : -47} r="1.6" />
        </g>
      ))}
    </svg>
  );
}
