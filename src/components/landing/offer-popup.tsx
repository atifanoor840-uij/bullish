import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, Check, Copy, Sparkle } from "lucide-react";
import { PLAN_TYPE, type Model } from "@/components/plan-picker";
import { APPLY_COUPON_EVENT } from "@/components/portal/OffersTicker";
import { LogoMark, SantaHat } from "@/components/site/primitives";
import { useCatalog } from "@/components/start/catalog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { newYear } from "@/lib/new-year";
import { offerReels, type Reel } from "@/lib/offers";
import { fmtDate, sizeLabel } from "@/lib/portal";

const AGAIN_MS = 86_400_000;
/** The buy page is where the offer matters, so it opens almost at once there. */
const DELAY_MS = { landing: 6000, buy: 1200 };

/** True when this visitor already saw this exact offer, on this page, less than a day ago. */
function seenRecently(key: string, offer: string) {
  try {
    const [seen, at] = (localStorage.getItem(key) ?? "").split("|");
    return seen === offer && Date.now() - Number(at) < AGAIN_MS;
  } catch {
    return false;
  }
}

/** "on $50K, $100K accounts" when every BOGO shares its sizes. */
function sizesText(reels: Reel[]) {
  const lists = reels
    .filter((r) => r.bogo)
    .map((r) =>
      (r.bogo!.accountSizes ?? [])
        .map(Number)
        .sort((a, b) => a - b)
        .map(sizeLabel)
        .join(", "),
    );
  if (!lists.some(Boolean)) return "";
  return lists.every((l) => l === lists[0])
    ? `Free accounts on ${lists[0]} sizes`
    : "Free accounts on selected sizes";
}

/**
 * Slot machine popup, one reel per program. Everything in it comes from the CRM, so it only promises
 * the free accounts an order really gets. Shown once a day per offer and page.
 */
export function OfferPopup({ place }: { place: "landing" | "buy" }) {
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const coupon = catalog?.coupon;
  const reels = offerReels(catalog?.offers ?? [], !!coupon);
  const offer = reels.length
    ? [
        coupon?.code ?? "",
        ...reels.map((r) => (r.bogo ? `${r.bogo.id}:${r.bogo.freeQuantity}` : "-")),
      ].join()
    : "";

  useEffect(() => {
    const key = `bullish:offer-popup:${place}`;
    if (!offer || seenRecently(key, offer)) return;
    const id = setTimeout(() => {
      setOpen(true);
      try {
        localStorage.setItem(key, `${offer}|${Date.now()}`);
      } catch {
        /* private mode: it may show again on the next visit */
      }
    }, DELAY_MS[place]);
    return () => clearTimeout(id);
  }, [offer, place]);

  if (!offer) return null;

  const year = newYear();
  const festive = !!year || new Date().getMonth() === 11;
  const bogos = reels.flatMap((r) => r.bogo ?? []);
  const starts = bogos
    .flatMap((o) => o.startsAt ?? [])
    .sort()
    .at(-1);
  const ends = [...bogos, ...(coupon ? [coupon] : [])].flatMap((o) => o.expiresAt ?? []).sort()[0];
  const sizes = sizesText(reels);

  const copy = () =>
    void navigator.clipboard
      ?.writeText(coupon!.code)
      .then(() => setCopied(true))
      .catch(() => {});

  const choose = () => {
    if (coupon) window.dispatchEvent(new CustomEvent(APPLY_COUPON_EVENT, { detail: coupon.code }));
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        // Start at the top, not scrolled down to the first button.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="blue-theme offer-popup z-[9999] block max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[min(46rem,max(22rem,calc(100dvh-1.5rem)))] overflow-x-hidden overflow-y-auto border-0 p-0 sm:rounded-3xl"
      >
        <div className="op-scene" data-festive={festive || undefined}>
          <div className="op-stage">
            <div className="op-top">
              <span className="op-brand">
                <span className="relative">
                  <LogoMark className="op-logo" />
                  {festive && <SantaHat className="op-hat" />}
                </span>
                BULLISH4EX
              </span>
              <span className="op-limited">
                <Sparkle aria-hidden />
                Limited time offer
              </span>
            </div>

            <div className="op-machine">
              <span className="op-lever" aria-hidden />
              <DialogTitle className="op-title">
                <span>{year ? `New Year ${year}` : festive ? "Year-End" : "Special"}</span>{" "}
                {year ? "Sale" : "Offer"}
              </DialogTitle>

              <div className="op-frame">
                <Bulbs />
                <ul className="op-reels">
                  {reels.map((r, i) => {
                    const buy = r.bogo?.buyQuantity || 1;
                    const free = r.bogo?.freeQuantity || 1;
                    return (
                      <li key={r.model} style={{ "--i": i } as CSSProperties}>
                        <div className="op-reel">
                          <span className="op-model">{PLAN_TYPE[r.model as Model]}</span>
                          <span className="op-buy">{r.bogo ? `Buy ${buy}, get` : "Save"}</span>{" "}
                          <strong>{r.bogo ? free : `${coupon!.discountPercent}%`}</strong>{" "}
                          <span className={`op-free ${r.bogo ? "" : "op-off"}`}>
                            {r.bogo ? "Free" : "Off"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {coupon && (
                <p className="op-code">
                  {bogos.length ? "Plus " : ""}
                  {coupon.discountPercent}% off
                  <button type="button" onClick={copy} aria-label={`Copy code ${coupon.code}`}>
                    {coupon.code}
                    {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  </button>
                  <span className="sr-only" role="status">
                    {copied ? "Copied" : ""}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="op-foot">
            {place === "buy" ? (
              <button type="button" onClick={choose} className="op-cta">
                Choose my account <ArrowRight aria-hidden />
              </button>
            ) : (
              <a
                href={`/pricing${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ""}`}
                className="op-cta"
              >
                Choose my account <ArrowRight aria-hidden />
              </a>
            )}
            <DialogDescription className="op-dates">
              {ends && (
                <b>
                  Exclusive offer {starts ? "from" : "until"}{" "}
                  <span className="whitespace-nowrap">
                    {starts && `${fmtDate(starts)} – `}
                    {fmtDate(ends)}
                  </span>
                </b>
              )}
              <span>{sizes ? `${sizes}. ` : ""}Simulated accounts.</span>
            </DialogDescription>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Marquee lights above and below the reels. */
function Bulbs() {
  const row = (side: string, n: number) => (
    <span className={`op-bulbs op-bulbs-${side}`}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
  return (
    <span aria-hidden>
      {row("top", 18)}
      {row("bottom", 18)}
    </span>
  );
}
