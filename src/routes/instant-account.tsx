import { createFileRoute } from "@tanstack/react-router";
import { ContentPageView, contentHead } from "@/components/site/content-page";
import { programPages } from "@/lib/content";

const page = programPages.instant;

export const Route = createFileRoute("/instant-account")({
  head: () => contentHead(page),
  component: () => <ContentPageView page={page} />,
});
