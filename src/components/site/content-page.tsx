/** Layout of the program, guide, FAQ and policy pages. */
import type { ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { discountFor } from "@/components/plan-picker";
import { MODEL_OF, TYPE_SLUG } from "@/components/site/pricing";
import { useCatalog } from "@/components/start/catalog";
import { useHideChatOffer } from "@/hooks/use-hide-chat-offer";
import type { ContentPage } from "@/lib/content";
import { flexFeeAfterPass } from "@/lib/flexFee";
import { price, sizeLabel } from "@/lib/portal";
import { computeCheckoutTotal } from "@/lib/propApi";
import type { PlanType } from "@/lib/site-data";
import { Footer } from "./bottom";
import { Navbar } from "./top";

const ORIGIN = "https://www.bullish4ex.site";

export function contentHead(page: { path: string; title: string; description: string }) {
  const url = ORIGIN + page.path;
  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.description },
      { name: "theme-color", content: "#070b16" },
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.description },
      { property: "og:url", content: url },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: page.title },
      { name: "twitter:description", content: page.description },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export function PageShell({
  label,
  h1,
  intro,
  children,
}: {
  label: string;
  h1: string;
  intro?: string[];
  children: ReactNode;
}) {
  return (
    <div className="blue-theme et-page">
      <Navbar />
      <main className="et-rest et-static et-under-nav">
        <div className="page-panel">
          <article className="mx-auto max-w-3xl px-5">
            <header>
              <span className="site-pill inline-flex rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {label}
              </span>
              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl">
                {h1}
              </h1>
              {intro?.map((p) => (
                <p key={p} className="mt-4 text-base leading-relaxed text-muted-foreground">
                  {p}
                </p>
              ))}
            </header>
            {children}
          </article>
        </div>
      </main>
      <div className="et-rest et-static">
        <Footer />
      </div>
    </div>
  );
}

const th = "px-3 py-3 font-medium sm:px-4";
const td = "px-3 py-3 tabular-nums sm:px-4";

/** Live prices of one program, by the same formula as checkout. */
function PriceTable({ type }: { type: PlanType }) {
  useHideChatOffer(80); // its promo card covers the price table
  const catalog = useCatalog();
  const plans = (catalog?.plans ?? [])
    .filter((p) => p.model === MODEL_OF[type])
    .sort((a, b) => a.size - b.size);
  const flex = type === "Flex";
  const coupon = flex ? undefined : catalog?.coupon;
  const heads = flex
    ? ["Account", "Today", "If you pass", "Total"]
    : coupon
      ? ["Account", "Regular", `With ${coupon.code}`]
      : ["Account", "Price"];
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-bold">
        {flex ? "The full price, before you start" : "Prices"}
      </h2>
      {plans.length ? (
        <div className="glass mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                {heads.map((h) => (
                  <th key={h} scope="col" className={th}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {plans.map((p) => {
                const now = computeCheckoutTotal({
                  catalogPrice: p.price,
                  discountPercent: discountFor(p, coupon?.discountPercent),
                });
                const later = flexFeeAfterPass(p);
                return (
                  <tr key={p.id}>
                    <th scope="row" className={`${td} font-semibold`}>
                      <a
                        href={`/pricing?type=${TYPE_SLUG[type]}&size=${p.size / 1000}k`}
                        className="text-primary hover:underline"
                      >
                        {sizeLabel(p.size)}
                      </a>
                    </th>
                    {coupon && <td className={`${td} text-muted-foreground`}>{price(p.price)}</td>}
                    <td className={`${td} font-semibold`}>{price(now)}</td>
                    {flex && <td className={td}>{price(later)}</td>}
                    {flex && <td className={`${td} font-semibold`}>{price(now + later)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="glass mt-4 min-h-40 p-6 text-sm text-muted-foreground">
          {catalog ? (
            <>
              Prices could not be loaded. See the{" "}
              <a href="/pricing" className="text-primary hover:underline">
                pricing page
              </a>
              .
            </>
          ) : (
            "Loading prices…"
          )}
        </p>
      )}
    </section>
  );
}

export function SimulatedNote() {
  return (
    <p className="mt-12 rounded-xl border border-border bg-surface-alt p-5 text-sm leading-relaxed text-muted-foreground">
      Bullish4ex accounts are simulated accounts in a demo environment, provided for education and
      evaluation. Program fees are service fees, not deposits or investments, and rewards are never
      guaranteed.{" "}
      <a href="/risk-disclosure" className="text-primary hover:underline">
        Read the risk disclosure
      </a>
      .
    </p>
  );
}

export function ContentPageView({ page }: { page: ContentPage }) {
  return (
    <PageShell label={page.plan ? "Program" : "Guide"} h1={page.h1} intro={page.intro}>
      {page.plan && <PriceTable type={page.plan} />}
      {page.sections.map((s) => (
        <section key={s.h} className="mt-10">
          <h2 className="font-display text-xl font-bold">{s.h}</h2>
          {s.p?.map((p) => (
            <p key={p} className="mt-3 text-base leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
          {s.list && (
            <ul className="mt-4 space-y-2.5">
              {s.list.map((i) => (
                <li key={i} className="flex gap-3 text-base leading-relaxed text-muted-foreground">
                  <Check className="mt-1.5 h-4 w-4 shrink-0 text-profit" aria-hidden />
                  <span>{i}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <a
        href={page.cta.href}
        className="mt-10 inline-flex items-center gap-2 rounded-xl bg-gold px-6 py-3.5 font-semibold text-primary-foreground transition hover:brightness-110"
      >
        {page.cta.label}
        <ArrowRight className="h-4 w-4" />
      </a>
      <nav aria-label="Related pages" className="mt-12 border-t border-border pt-6">
        <h2 className="font-display text-base font-semibold">Read next</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {page.related.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-sm text-primary hover:underline">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <SimulatedNote />
    </PageShell>
  );
}
