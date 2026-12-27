import { createFileRoute } from "@tanstack/react-router";
import { PageShell, SimulatedNote, contentHead } from "@/components/site/content-page";
import { guides } from "@/lib/content";

export const Route = createFileRoute("/guides/")({
  head: () =>
    contentHead({
      path: "/guides",
      title: "Trading Challenge Guides: Rules, Drawdown and Rewards | Bullish4ex",
      description:
        "Plain-English guides to prop firm challenges: drawdown, winning days, account size, news trading and how simulated rewards work.",
    }),
  component: GuidesPage,
});

function GuidesPage() {
  return (
    <PageShell
      label="Guides"
      h1="Trading challenge guides"
      intro={["Understand the rules before you pay for any evaluation, ours included."]}
    >
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {guides.map((g) => (
          <li key={g.path}>
            <a href={g.path} className="glass block h-full p-6 transition hover:border-primary/40">
              <h2 className="font-display text-lg font-semibold">{g.label}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{g.description}</p>
            </a>
          </li>
        ))}
      </ul>
      <SimulatedNote />
    </PageShell>
  );
}
