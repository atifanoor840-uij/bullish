import { createFileRoute } from "@tanstack/react-router";
import { ContentPageView, contentHead } from "@/components/site/content-page";
import { programPages } from "@/lib/content";

const page = programPages.twoStep;

export const Route = createFileRoute("/2-step-challenge")({
  head: () => contentHead(page),
  component: () => <ContentPageView page={page} />,
});
