import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { trackCustomPixel } from "@/lib/metaPixel";

/** Ids the bar watches: the pricing section, and the card inside it that holds the real buy button. */
export const PRICING_ID = "challenges";
export const SUMMARY_ID = "plan-summary";

/**
 * Phones only: keeps the picked plan, its price and a way back to the buy button on screen.
 * Hidden on the hero (which has its own button) and while the summary card itself is visible.
 */
export function StickyBuyBar({
  title,
  total,
  buttonCls,
}: {
  title: string;
  total: string;
  buttonCls: string;
}) {
  const [show, setShow] = useState(false);
  const [inPricing, setInPricing] = useState(false);

  useEffect(() => {
    const section = document.getElementById(PRICING_ID);
    const summary = document.getElementById(SUMMARY_ID);
    if (!section || !summary) return;
    let summaryVisible = false;
    let sectionVisible = false;
    const update = () => {
      setInPricing(sectionVisible);
      setShow(!summaryVisible && (sectionVisible || window.scrollY > window.innerHeight * 0.8));
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === summary) summaryVisible = e.isIntersecting;
          else sectionVisible = e.isIntersecting;
        }
        update();
      },
      { rootMargin: "-100px 0px -25% 0px" },
    );
    io.observe(section);
    io.observe(summary);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, []);

  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-white/10 bg-card px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs text-muted-foreground">{title}</span>
        <span className="block text-lg leading-6 font-bold tabular-nums">{total}</span>
      </span>
      <a
        href={`#${inPricing ? SUMMARY_ID : PRICING_ID}`}
        onClick={() =>
          trackCustomPixel("StickyBuyBarClick", {
            plan: title,
            from: inPricing ? "pricing" : "page",
          })
        }
        className={buttonCls}
      >
        {inPricing ? "Continue" : "Choose plan"}
        <ArrowRight className="h-4 w-4" />
      </a>
    </div>
  );
}
