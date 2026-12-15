import { Link } from "@tanstack/react-router";
import { certificates } from "@/lib/certificates";
import { fmt } from "./primitives";

const latest = [...certificates].sort((a, b) => b.date.localeCompare(a.date));

/** Moving row of payout certificates under the hero. Every card opens the Payouts page. */
export function PayoutRow() {
  return (
    <section aria-label="Payout certificates" className="relative border-y border-white/[0.06] py-5">
      <div className="mask-fade-x overflow-hidden motion-reduce:overflow-x-auto">
        {/* The list is rendered twice so the loop has no gap; the copy is hidden from keyboard and screen readers. */}
        <div className="marquee" style={{ ["--marquee-duration" as string]: "45s" }}>
          {[false, true].map((copy) => (
            <ul key={String(copy)} aria-hidden={copy || undefined} className={`flex shrink-0 ${copy ? "motion-reduce:hidden" : ""}`}>
              {latest.map((c) => (
                <li key={c.image} className="mr-3">
                  <Link
                    to="/payouts"
                    tabIndex={copy ? -1 : undefined}
                    aria-label={`${c.name}, ${c.country}, ${fmt(c.amount)} payout. View certificates`}
                    className="glass flex items-center gap-3.5 whitespace-nowrap px-4 py-3.5 hover:border-primary/60"
                  >
                    <img src={`https://flagcdn.com/w80/${c.flag}.png`} alt="" width={40} height={28} className="h-7 w-10 shrink-0 rounded-[4px] object-cover" />
                    <span className="mr-3">
                      <span className="block text-sm font-medium">{c.name}</span>
                      <span className="block text-xs text-muted-foreground">{c.country}</span>
                    </span>
                    <span className="font-display text-lg font-semibold tabular-nums text-profit">{fmt(c.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
