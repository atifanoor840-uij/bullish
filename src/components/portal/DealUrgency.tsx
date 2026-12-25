/** Urgency on the buy page. Everything shown comes from the coupon / offer set in the CRM: real end dates and real limits. */
import { useEffect, useRef, useState } from "react";
import { Clock, Flame } from "lucide-react";
import { price } from "@/lib/portal";
import { timeParts, type Deal } from "@/lib/deal";

/** Milliseconds left, ticking every second. Calls `onEnd` once when the deadline passes. */
function useTimeLeft(endsAt: number | undefined, onEnd?: () => void) {
  const [now, setNow] = useState(() => Date.now());
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endsAt) {
        clearInterval(id);
        end.current?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [endsAt]);
  return endsAt ? Math.max(0, endsAt - now) : 0;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Banner above the pickers: what ends, when, and how much this order saves. */
export function DealBanner({ deal, saving, onEnd }: { deal: Deal; saving: number; onEnd: () => void }) {
  const left = useTimeLeft(deal.endsAt, onEnd);
  const t = timeParts(left);
  const boxes = [{ v: t.days, l: "days" }, { v: t.hours, l: "hrs" }, { v: t.minutes, l: "min" }, { v: t.seconds, l: "sec" }].slice(t.days ? 0 : 1);
  return (
    <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-primary/40 bg-primary/10 p-4 sm:flex-row sm:items-center sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Flame className="h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">{deal.label}{left > 0 && " ends in"}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {saving > 1 ? <>You save <span className="font-semibold text-profit">{price(saving)}</span> on this order</> : "Applied to this order"}
            {deal.spotsLeft !== undefined && <span className="font-semibold text-foreground"> · Only {deal.spotsLeft} left</span>}
          </p>
        </div>
      </div>
      {left > 0 && (
        <div role="timer" aria-label="Time left on this offer" className="flex gap-2">
          {boxes.map((b) => (
            <span key={b.l} className="min-w-13 flex-1 rounded-lg border border-foreground/10 bg-background px-2 py-1.5 text-center sm:flex-none">
              <span className="block font-display text-lg leading-6 font-bold tabular-nums">{pad(b.v)}</span>
              <span className="block text-[11px] text-muted-foreground">{b.l}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** One-line countdown for the order summary and the phone checkout bar. */
export function DealTimer({ deal, className = "" }: { deal: Deal; className?: string }) {
  const left = useTimeLeft(deal.endsAt);
  if (!left) return null;
  const t = timeParts(left);
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary tabular-nums ${className}`}>
      <Clock className="h-3.5 w-3.5 shrink-0" />Offer ends in {t.days > 0 && `${t.days}d `}{pad(t.hours)}:{pad(t.minutes)}:{pad(t.seconds)}
    </span>
  );
}
