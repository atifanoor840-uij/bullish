import { createFileRoute } from "@tanstack/react-router";
import { ContentPageView, contentHead } from "@/components/site/content-page";
import { programPages } from "@/lib/content";

const page = programPages.flex;

export const Route = createFileRoute("/pay-after-pass")({
  head: () => contentHead(page),
  component: () => <ContentPageView page={page} />,
});
