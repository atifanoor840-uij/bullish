import { Check, Minus } from "lucide-react";
import { compareTypes, planTypes, type PlanType } from "@/lib/site-data";
import { CtaButton, Reveal, SectionHead } from "./primitives";

const TYPE_NAME: Record<PlanType, string> = { "1-Step": "1-Step", "2-Step": "2-Step", Instant: "Instant", Flex: "Pay After Pass" };

/* ---------------- Program comparison ---------------- */

export function ComparePrograms() {
  return (
    <section id="compare" className="relative scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead label="Compare programs" title="Which challenge fits you?" />
        <Reveal className="glass overflow-hidden">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Program comparison">
            <table className="w-full min-w-[820px] table-fixed text-left text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="sticky left-0 z-10 w-36 bg-card px-4 py-5 font-medium text-muted-foreground md:w-56 md:px-6">Rule</th>
                  {planTypes.map((t) => <th key={t} className="px-4 py-5 font-display text-base font-semibold">{TYPE_NAME[t]}</th>)}
                </tr>
              </thead>
              <tbody>
                {compareTypes.map((r) => (
                  <tr key={r.label} className="border-b border-white/[0.06] last:border-0">
                    <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-4 font-normal text-muted-foreground md:px-6">{r.label}</th>
                    {planTypes.map((t) => {
                      const v = r.values[t];
                      return (
                        <td key={t} className="px-4 py-4">
                          {typeof v === "string" ? v : v ? <><Check className="h-4 w-4 text-profit" /><span className="sr-only">Yes</span></> : <><Minus className="h-4 w-4 text-muted-foreground" /><span className="sr-only">No</span></>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
        <Reveal className="mt-8 flex justify-center"><CtaButton href="#challenges">Choose your challenge</CtaButton></Reveal>
      </div>
    </section>
  );
}
