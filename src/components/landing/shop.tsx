/** Ways to buy on the landing page: sticky menu, program tiles and popular accounts. Styles in shop.css. */
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { PLAN_TYPE, discountFor, plansOf, type Model } from "@/components/plan-picker";
import { LogoMark, SectionHead } from "@/components/site/primitives";
import { PICK_PLAN_EVENT, signupHref } from "@/components/site/pricing";
import { useCatalog, type Catalog } from "@/components/start/catalog";
import { trackCustomPixel } from "@/lib/metaPixel";
import { bogoBadge, bogoFor } from "@/lib/offers";
import { price, sizeLabel } from "@/lib/portal";
import { computeCheckoutTotal, type PricingPlan } from "@/lib/propApi";
import { compareTypes, popularSizes } from "@/lib/site-data";

/** What the trader pays today: the same formula as the pricing section and checkout. */
const totalOf = (p: PricingPlan, catalog: Catalog) =>
  computeCheckoutTotal({
    catalogPrice: p.price,
    discountPercent: discountFor(p, catalog.coupon?.discountPercent),
  });

function Price({ now, full }: { now: number; full: number }) {
  return (
    <>
      <b>{price(now)}</b>
      {full - now > 1 && (
        <s>
          <span className="sr-only">Normal price </span>
          {price(full)}
        </s>
      )}
    </>
  );
}

/* ---------------- Sticky menu ---------------- */

const stickyLinks = [
  { label: "Programs", href: "#programs" },
  { label: "Payouts", href: "/payouts" },
  { label: "How it works", href: "#how" },
  { label: "FAQ", href: "#faq" },
];

/** Slides in once the hero, which has its own menu, is scrolled away. */
export function StickyNav() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 0.8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  if (!show) return null;
  return (
    <header className="sh-nav">
      <a href="/" className="sh-nav-logo" aria-label="Bullish 4ex home">
        <LogoMark className="h-7 w-auto" />
        <span>BULLISH4EX</span>
      </a>
      <nav aria-label="Sections">
        {stickyLinks.map((l) => (
          <a key={l.label} href={l.href}>
            {l.label}
          </a>
        ))}
      </nav>
      <div className="sh-nav-side">
        <a href="/login">Login</a>
        <a
          href="#challenges"
          className="sh-btn sh-nav-cta"
          onClick={() => trackCustomPixel("LandingCtaClick", { place: "sticky-nav" })}
        >
          Start challenge
        </a>
      </div>
    </header>
  );
}

/* ---------------- Program tiles ---------------- */

const programs: { model: Model; name: string; line: string }[] = [
  { model: "Two Step", name: "2-Step", line: "Lower targets, split over two stages" },
  { model: "One Step", name: "1-Step", line: "One target, one stage" },
  { model: "Instant", name: "Instant", line: "Skip the evaluation phase" },
  { model: "Flex", name: "Pay After Pass", line: "Small fee now, the rest only if you pass" },
];

const ruleOf = (label: string, model: Model) =>
  String(compareTypes.find((r) => r.label === label)!.values[PLAN_TYPE[model]]);

/** One tile per program with its lowest price. The button opens that program in the pricing section. */
export function ProgramTiles() {
  const catalog = useCatalog();
  const plans = catalog?.plans;
  return (
    <section id="programs" className="sh-tiles" aria-labelledby="programs-title">
      <h2 id="programs-title" className="sr-only">
        Choose a program
      </h2>
      {programs.map(({ model, name, line }) => {
        const cheapest = plansOf(plans ?? [], model)
          .map((p) => ({ now: totalOf(p, catalog!), full: p.price }))
          .sort((a, b) => a.now - b.now)[0];
        // Not on sale right now.
        if (plans && !cheapest) return null;
        const target = ruleOf("Profit target", model);
        return (
          <article key={model} className="sh-tile" data-model={PLAN_TYPE[model]}>
            <h3>{name}</h3>
            <p className="sh-line">{line}</p>
            <dl>
              <div>
                <dt>Target</dt>
                <dd>{target === "—" ? "None" : target}</dd>
              </div>
              <div>
                <dt>Max loss</dt>
                <dd>{ruleOf("Max overall loss", model)}</dd>
              </div>
            </dl>
            <p className="sh-price">
              {cheapest && (
                <>
                  From <Price {...cheapest} />
                </>
              )}
            </p>
            <a
              href="#challenges"
              className="sh-btn"
              onClick={() => {
                window.dispatchEvent(new CustomEvent(PICK_PLAN_EVENT, { detail: model }));
                trackCustomPixel("LandingCtaClick", { place: "program-tile", plan: name });
              }}
            >
              Choose {name}
            </a>
          </article>
        );
      })}
    </section>
  );
}

/* ---------------- Popular accounts ---------------- */

/**
 * 2-Step accounts in the popular sizes, one click from sign-up. Removed when prices cannot be loaded.
 * The section is there from the start, because the scroll fade (motion.ts) only finds sections on page load.
 */
export function PopularAccounts() {
  const catalog = useCatalog();
  const plans = plansOf(catalog?.plans ?? [], "Two Step").filter((p) =>
    popularSizes.includes(p.size),
  );
  if (catalog && !plans.length) return null;
  const coupon = catalog?.coupon;
  return (
    <section id="popular" className="relative">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHead
          label="2-Step accounts"
          title="Popular account sizes"
          sub={
            coupon
              ? `Code ${coupon.code} (${coupon.discountPercent}% off) is already in these prices.`
              : "One-time fee, refunded with your first payout."
          }
        />
        <ul className="sh-cards">
          {plans.map((p) => {
            const now = totalOf(p, catalog!);
            const offer = bogoFor(catalog!.offers, p.model, p.size)[0];
            return (
              <li key={p.id} className="glass sh-card">
                <p className="sh-tag">{offer ? bogoBadge(offer) : ""}</p>
                <h3>{sizeLabel(p.size)}</h3>
                <p className="sh-line">2-Step simulated account</p>
                <p className="sh-price">
                  <Price now={now} full={p.price} />
                </p>
                <a
                  href={signupHref({ plan: p.id, ...(coupon ? { coupon: coupon.code } : {}) })}
                  className="sh-btn"
                  onClick={() =>
                    trackCustomPixel("LandingCtaClick", {
                      place: "popular-account",
                      plan: `2-Step ${sizeLabel(p.size)}`,
                    })
                  }
                >
                  Start for {price(now)} <ArrowRight aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Want another size or program?{" "}
          <a href="#challenges" className="font-semibold text-primary hover:underline">
            See every option
          </a>
        </p>
      </div>
    </section>
  );
}
