import { createFileRoute } from "@tanstack/react-router";
import { PageShell, SimulatedNote, contentHead } from "@/components/site/content-page";
import { faqs } from "@/lib/site-data";

export const Route = createFileRoute("/faq")({
  head: () => ({
    ...contentHead({
      path: "/faq",
      title: "FAQ: Challenges, Rules, Fees and Rewards | Bullish4ex",
      description:
        "Answers about Bullish4ex simulated trading challenges: account types, drawdown, winning days, Pay After Pass fees, refunds and reward requests.",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        }),
      },
    ],
  }),
  component: FaqPage,
});

function FaqPage() {
  return (
    <PageShell label="Help" h1="Frequently asked questions">
      <dl className="mt-10 divide-y divide-border">
        {faqs.map(([q, a]) => (
          <div key={q} className="py-6">
            <dt className="font-display text-lg font-semibold">{q}</dt>
            <dd className="mt-2 text-base leading-relaxed text-muted-foreground">{a}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-base text-muted-foreground">
        Still have a question?{" "}
        <a href="/contact" className="text-primary hover:underline">
          Contact support
        </a>{" "}
        or{" "}
        <a href="/pricing" className="text-primary hover:underline">
          compare the programs
        </a>
        .
      </p>
      <SimulatedNote />
    </PageShell>
  );
}
