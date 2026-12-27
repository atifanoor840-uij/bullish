import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/site/top";
import { Pricing } from "@/components/site/pricing";
import { Footer } from "@/components/site/bottom";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing & Evaluation Plans — Bullish4ex" },
      {
        name: "description",
        content: "Compare Bullish4ex evaluation plans: 1-Step, 2-Step, Instant and Flex challenges on simulated accounts. Clear rules, transparent pricing.",
      },
      { name: "theme-color", content: "#070b16" },
      { property: "og:title", content: "Pricing & Evaluation Plans — Bullish4ex" },
      {
        property: "og:description",
        content: "Pick a skill-based trading evaluation that fits you. Transparent pricing on simulated accounts.",
      },
      { property: "og:url", content: "https://www.bullish4ex.site/pricing" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.bullish4ex.site/pricing" }],
  }),
  component: PricingPage,
});

function PricingPage() {
  return (
    <div className="blue-theme et-page">
      <Navbar />
      <main className="et-rest et-static et-under-nav">
        <Pricing as="h1" />
      </main>
      <div className="et-rest et-static">
        <Footer />
      </div>
    </div>
  );
}
