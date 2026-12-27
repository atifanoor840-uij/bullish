import { createFileRoute, notFound } from "@tanstack/react-router";
import { ContentPageView, contentHead } from "@/components/site/content-page";
import { guideBySlug } from "@/lib/content";

export const Route = createFileRoute("/guides/$slug")({
  loader: ({ params }) => {
    const page = guideBySlug(params.slug);
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => (loaderData ? contentHead(loaderData) : {}),
  component: GuidePage,
});

function GuidePage() {
  return <ContentPageView page={Route.useLoaderData()} />;
}
