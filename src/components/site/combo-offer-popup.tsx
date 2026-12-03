import { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { propApi, type Offer } from "@/lib/propApi";
import { comboFor, comboItems, comboPriceOf } from "@/lib/offers";
import { money, sizeLabel } from "@/lib/portal";

const STORAGE_KEY = "b4x_combo_offer_seen";
const OPEN_DELAY_MS = 1200;

/**
 * Landing-page combo offer popup.
 * Syncs with the live combo offer configured in Admin → Offers (defaults to $5K + $3K for $10).
 * Shows once per browser session, shortly after the page loads.
 */
export function ComboOfferPopup() {
  const [open, setOpen] = useState(false);
  const [offer, setOffer] = useState<Offer | null>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      /* storage blocked — just show it */
    }
    if (seen) return;

    let cancelled = false;
    let timer: number | undefined;

    propApi.catalog.offers()
      .then((res) => {
        if (cancelled) return;
        const liveCombo = comboFor(res.offers)[0];
        if (!liveCombo) return;
        setOffer(liveCombo);
        timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
      })
      .catch(() => {
        if (cancelled) return;
        timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
      });

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Third-party chat / promo widget sits above everything — hide it while the popup is open.
  useEffect(() => {
    if (!open) return;
    const el = document.getElementById("zentry-widget-root");
    if (!el) return;
    const prev = el.style.display;
    el.style.display = "none";
    return () => {
      el.style.display = prev;
    };
  }, [open]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* ignore */
      }
    }
  };

  const items = offer ? comboItems(offer) : [{ model: "Two Step", size: 5000 }, { model: "Two Step", size: 3000 }];
  const accounts = items.map((x) => sizeLabel(x.size));
  const comboPrice = offer ? comboPriceOf(offer) : 10;
  const formattedPrice = money(comboPrice, comboPrice % 1 ? 2 : 0);
  const nextPath = `/dashboard/new-challenge?combo=${encodeURIComponent(offer?.id ?? "1")}`;
  const signupHref = `/signup?next=${encodeURIComponent(nextPath)}`;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby="combo-offer-desc"
          className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-primary/25 bg-card text-card-foreground shadow-[0_30px_80px_-20px_rgba(37,99,235,0.45)] outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(59,130,246,0.35),transparent)]" />

          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-background/60 text-muted-foreground transition hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>

          <div className="relative px-5 pb-5 pt-7 sm:px-6 sm:pb-6">
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                <Sparkles className="h-3 w-3" />
                Limited Combo Offer
              </span>
            </div>

            <DialogPrimitive.Title className="mt-3 text-center text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
              {accounts.length === 2 ? <>Two accounts. <span className="text-gold">One tiny price.</span></> : <>{offer?.name || "Combo Offer"}</>}
            </DialogPrimitive.Title>
            <p id="combo-offer-desc" className="mt-1.5 text-center text-xs text-muted-foreground sm:text-sm">
              {offer?.description || `${accounts.join(" + ")} evaluation accounts in one combo.`}
            </p>

            {accounts.length === 2 ? (
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                {accounts.map((size, i) => (
                  <div
                    key={`${size}-${i}`}
                    className={`${i === 0 ? "col-start-1" : "col-start-3"} row-start-1 rounded-2xl border border-white/10 bg-background/60 px-2 py-3 text-center`}
                  >
                    <div className="text-2xl font-bold tracking-tight sm:text-3xl">{size}</div>
                    <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Account</div>
                  </div>
                ))}
                <div className="col-start-2 row-start-1 flex h-8 w-8 items-center justify-center rounded-full bg-gold text-base font-bold text-primary-foreground shadow-gold">
                  +
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {accounts.map((size, i) => (
                  <div key={`${size}-${i}`} className="rounded-2xl border border-white/10 bg-background/60 px-4 py-2.5 text-center">
                    <div className="text-xl font-bold tracking-tight">{size}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Account</div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/[0.08] px-4 py-2.5">
              <span className="text-sm font-medium text-muted-foreground">Combo price</span>
              <span className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight text-foreground">{formattedPrice}</span>
                <span className="text-xs text-muted-foreground">total</span>
              </span>
            </div>

            <a
              href={signupHref}
              onClick={() => handleOpenChange(false)}
              className="group mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-primary-foreground shadow-gold transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:text-base"
            >
              Claim Combo — {formattedPrice}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </a>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="mt-2 w-full cursor-pointer text-center text-xs text-muted-foreground transition hover:text-foreground"
            >
              Maybe later
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
