import { createFileRoute } from "@tanstack/react-router";
import { LegalText } from "@/components/site/bottom";
import { PageShell, contentHead } from "@/components/site/content-page";

export const Route = createFileRoute("/risk-disclosure")({
  head: () =>
    contentHead({
      path: "/risk-disclosure",
      title: "Risk Disclosure | Bullish4ex",
      description:
        "Bullish4ex accounts are simulated. Read what program fees are, what we do not provide, and why passing and rewards are never guaranteed.",
    }),
  component: RiskPage,
});

function RiskPage() {
  return (
    <PageShell
      label="Legal"
      h1="Risk disclosure"
      intro={[
        "Read this before you buy any program. If anything here is unclear, contact support first.",
      ]}
    >
      <div className="mt-10 space-y-8 text-base leading-relaxed text-muted-foreground">
        <div className="space-y-2">
          <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-foreground/90">
            No guarantee of passing or rewards
          </h2>
          <p>
            Many traders do not pass an evaluation. Breaking a program rule closes the account.
            Rewards depend on the program rules and identity verification, and are never guaranteed.
          </p>
        </div>
        <LegalText />
      </div>
    </PageShell>
  );
}
