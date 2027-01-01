import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";
import { EveryTradeHero, EveryTradePage, FundedMarquee, TradingCollage } from "@/components/landing/every-trade";
import { OfferMarquee } from "@/components/landing/offer-marquee";
import { LandingNewYearSale } from "@/components/landing/new-year-sale";
import { PopularAccounts, ProgramTiles, StickyNav } from "@/components/landing/shop";
import { OfferPopup } from "@/components/landing/offer-popup";
import { ARCHIVO_URL, HERO_IMG } from "@/components/landing/media";
import { Stats } from "@/components/site/top";
import { PayoutRow } from "@/components/site/payout-row";
import { HowItWorks, Pricing } from "@/components/site/pricing";
import { Comparison } from "@/components/site/comparison";
import { TraderVideos } from "@/components/site/trader-videos";
import { Markets } from "@/components/site/markets";
import { ComparePrograms } from "@/components/site/sections";
import { SocialSection } from "@/components/site/social";
import { FaqSection, FinalCta, Footer } from "@/components/site/bottom";

import { faqs } from "@/lib/site-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bullish4ex — Simulated Trading Challenges up to $200K, No Time Limit" },
      {
        name: "description",
        content: "Take a simulated trading challenge from $3K to $200K. Clear rules, no time limit, 1-Step, 2-Step, Instant and Pay After Pass programs. See exact prices and rules before you start.",
      },
      {
        name: "keywords",
        content: "trading challenge, prop firm evaluation, simulated accounts, skill-based programs, educational purposes, bullish4ex",
      },
      { name: "theme-color", content: "#070b16" },
      { property: "og:title", content: "Bullish4ex — Simulated Trading Challenges up to $200K, No Time Limit" },
      {
        property: "og:description",
        content: "Skill-based trading evaluations on simulated accounts. Practice disciplined risk management with virtual funds.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.bullish4ex.site/" },
      { property: "og:image", content: "https://www.bullish4ex.site/hero-candle.webp" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Bullish4ex — Simulated Trading Challenges up to $200K, No Time Limit" },
      {
        name: "twitter:description",
        content: "Skill-based programs and prop firm evaluations on simulated accounts. Learn and practice with clear risk-management rules.",
      },
    ],
    links: [
      { rel: "canonical", href: "https://www.bullish4ex.site/" },
      { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: ARCHIVO_URL },
      { rel: "preload", as: "image", href: HERO_IMG, fetchPriority: "high" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": faqs.map(([q, a]) => ({
            "@type": "Question",
            "name": q,
            "acceptedAnswer": {
              "@type": "Answer",
              "text": a,
            },
          })),
        }),
      },
    ],
  }),
  // The HTML is the same for every visitor (prices load in the browser), so the CDN may keep it.
  headers: () => ({
    "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
  }),
  component: Index,
});

function Index() {
  return (
    <MotionConfig reducedMotion="user">
      <EveryTradePage>
        <OfferMarquee />
        <StickyNav />
        <OfferPopup place="landing" />
        <main>
          <EveryTradeHero />
          <LandingNewYearSale />
          <ProgramTiles />
          <div className="et-rest">
            <Pricing />
            <PayoutRow />
            <TraderVideos />
            <HowItWorks />
            <ComparePrograms />
          </div>
          <TradingCollage />
          <div className="et-rest">
            <Stats />
            <PopularAccounts />
            <Comparison />
          </div>
          <FundedMarquee />
          <div className="et-rest">
            <Markets />
            <FaqSection />
            <SocialSection />
            <FinalCta />
          </div>
        </main>
        <div className="et-rest">
          <Footer />
        </div>
      </EveryTradePage>
    </MotionConfig>
  );
}
