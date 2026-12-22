import { createFileRoute } from "@tanstack/react-router";
import { PayoutRow } from "@/components/site/payout-row";
import { TraderVideos } from "@/components/site/trader-videos";
import { StartHero, StartNav } from "@/components/start/hero";
import { StartPricing } from "@/components/start/pricing";
import {
  StartAbout,
  StartCta,
  StartFaq,
  StartFooter,
  StartMarkets,
  StartSteps,
  StartWhy,
} from "@/components/start/sections";

const title = "Start a Trading Evaluation — Bullish4ex";
const description =
  "Compare 1-Step, 2-Step, Instant and Flex evaluations side by side. Simulated accounts up to $200K, clear drawdown rules and no time limits.";

/**
 * Alternative landing page with the same sections as "/".
 * It repeats the homepage content, so it keeps the root canonical URL instead of setting its own.
 */
export const Route = createFileRoute("/start")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&display=swap",
      },
    ],
  }),
  component: StartPage,
});

function StartPage() {
  return (
    <div
      id="top"
      className="start-page min-h-screen overflow-x-clip bg-background text-foreground antialiased selection:bg-primary/40"
    >
      <StartNav />
      <main>
        <StartHero />
        <PayoutRow />
        <StartWhy />
        <StartPricing />
        <TraderVideos />
        <StartAbout />
        <StartSteps />
        <StartMarkets />
        <StartFaq />
        <StartCta />
      </main>
      <StartFooter />
    </div>
  );
}
