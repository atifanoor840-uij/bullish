import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Gift } from "lucide-react";
import { DealTimer } from "@/components/portal/DealUrgency";
import { discountFor } from "@/components/plan-picker";
import { useCatalog } from "@/components/start/catalog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { dealFor } from "@/lib/deal";
import { price, sizeLabel } from "@/lib/portal";
import { computeCheckoutTotal } from "@/lib/propApi";

const SEEN_KEY = "bullish:offer-popup";
const DELAY_MS = 6000;
const AGAIN_MS = 86_400_000;

/** True when this visitor closed the popup for this coupon less than a day ago. */
function seenRecently(code: string) {
  try {
    const [seenCode, at] = (localStorage.getItem(SEEN_KEY) ?? "").split("|");
    return seenCode === code && Date.now() - Number(at) < AGAIN_MS;
  } catch {
    return false;
  }
}

/**
 * Landing page popup for the best live coupon. Everything in it comes from the CRM, so it stops
 * appearing when the coupon ends. Shown a few seconds after arrival, once a day per coupon.
 */
export function OfferPopup() {
  const catalog = useCatalog();
  const coupon = catalog?.coupon;
  const code = coupon?.code;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code || seenRecently(code)) return;
    const id = setTimeout(() => {
      setOpen(true);
      try {
        localStorage.setItem(SEEN_KEY, `${code}|${Date.now()}`);
      } catch {
        /* private mode: it may show again on the next visit */
      }
    }, DELAY_MS);
    return () => clearTimeout(id);
  }, [code]);

  if (!coupon) return null;

  const totals = (catalog.plans ?? [])
    .filter((p) => p.model !== "Flex")
    .map((p) =>
      computeCheckoutTotal({
        catalogPrice: p.price,
        discountPercent: discountFor(p, coupon.discountPercent),
      }),
    );
  const deal = dealFor({ coupon });
  const bogo = catalog.bogo;

  const copy = () =>
    void navigator.clipboard
      ?.writeText(coupon.code)
      .then(() => setCopied(true))
      .catch(() => {});

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="blue-theme offer-popup z-[9999] max-h-[calc(100dvh-2rem)] overflow-y-auto w-[calc(100vw-2rem)] max-w-md gap-0 rounded-2xl border-primary/40 bg-card p-6 text-center text-foreground sm:rounded-2xl">
        <DialogTitle className="font-display text-4xl leading-tight font-bold tracking-normal sm:text-5xl">
          {coupon.discountPercent}% off
        </DialogTitle>
        <DialogDescription className="mt-2 text-base text-muted-foreground">
          1-Step, 2-Step and Instant simulated accounts
          {totals.length > 0 && (
            <>
              , now from{" "}
              <span className="font-semibold text-foreground">{price(Math.min(...totals))}</span>
            </>
          )}
          .
        </DialogDescription>

        <button
          type="button"
          onClick={copy}
          aria-label={`Copy code ${coupon.code}`}
          className="mt-6 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-dashed border-primary/60 bg-primary/10 px-4 font-display text-xl font-bold tracking-wider transition hover:bg-primary/20"
        >
          {coupon.code}
          {copied ? (
            <Check className="h-4 w-4 text-profit" aria-hidden />
          ) : (
            <Copy className="h-4 w-4 text-muted-foreground" aria-hidden />
          )}
          <span className="sr-only" role="status">
            {copied ? "Copied" : ""}
          </span>
        </button>

        {bogo && (
          <p className="mt-4 flex items-start justify-center gap-2 text-sm text-muted-foreground">
            <Gift className="mt-0.5 h-4 w-4 shrink-0 text-profit" aria-hidden />
            <span>
              Buy {bogo.buyQuantity || 1}, get {bogo.freeQuantity || 1} free
              {bogo.accountSizes?.length
                ? ` on selected ${bogo.accountSizes
                    .map(Number)
                    .sort((a, b) => a - b)
                    .map(sizeLabel)
                    .join(", ")} accounts`
                : ""}
            </span>
          </p>
        )}

        <a
          href={`/pricing?coupon=${encodeURIComponent(coupon.code)}`}
          className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold px-5 font-semibold text-white transition hover:brightness-110"
        >
          See discounted prices
          <ArrowRight className="h-4 w-4" aria-hidden />
        </a>
        {deal && <DealTimer deal={deal} className="mt-4 justify-center" />}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mx-auto mt-2 min-h-11 px-4 text-sm text-muted-foreground transition hover:text-foreground"
        >
          No thanks
        </button>
      </DialogContent>
    </Dialog>
  );
}
