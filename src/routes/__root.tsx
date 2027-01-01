import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { THEME_SCRIPT } from "@/components/site/theme-toggle";
import { syncAnalytics } from "@/lib/analytics";
import { META_PIXEL_IDS } from "@/lib/metaPixelIds";
import { reportLovableError } from "../lib/lovable-error-reporting";

/** Inter and Sora, added by script so that they never hold back the first paint (most pages use Archivo instead). */
const FONT_SCRIPT = `(function(l){l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@500;600;700;800&display=swap";document.head.appendChild(l)})(document.createElement("link"))`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=5" },
      { title: "Bullish4ex — Prop Firm Evaluation & Trading Challenges" },
      {
        name: "description",
        content: "Bullish4ex offers skill-based trading evaluations and simulated accounts designed for educational purposes. Complete a trading challenge and build disciplined risk-management skills.",
      },
      {
        name: "keywords",
        content: "trading challenge, prop firm evaluation, simulated accounts, skill-based programs, educational purposes, bullish4ex",
      },
      { name: "author", content: "Bullish4ex" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "theme-color", content: "#0a0a0c" },
      { property: "og:site_name", content: "Bullish4ex" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "Bullish4ex — Trading Challenges & Prop Firm Evaluation" },
      {
        property: "og:description",
        content: "Skill-based trading evaluations and simulated accounts for educational purposes. Learn and practice with clear risk-management rules.",
      },
      { property: "og:url", content: "https://www.bullish4ex.site" },
      { property: "og:image", content: "https://www.bullish4ex.site/hero-candle.webp" },
      { property: "og:image:alt", content: "Bullish4ex Simulated Trading Evaluation Platform" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@bullish4ex" },
      { name: "twitter:title", content: "Bullish4ex — Prop Firm Evaluation & Forex Trading Challenges" },
      {
        name: "twitter:description",
        content: "Complete a skill-based trading evaluation on simulated accounts. Track your progress and learn at your own pace.",
      },
      { name: "twitter:image", content: "https://www.bullish4ex.site/hero-candle.webp" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    /* The landing page adds a "js" class to <html> before React loads. */
    <html lang="en" className="dark" data-site-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: FONT_SCRIPT }} />
        {/* Structured Data (Schema.org JSON-LD) for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://www.bullish4ex.site/#organization",
                  "name": "Bullish4ex",
                  "url": "https://www.bullish4ex.site",
                  "logo": "https://www.bullish4ex.site/logo-mark.png",
                  "description": "Educational platform providing skill-based trading evaluations and simulated accounts for traders who want to build disciplined trading habits.",
                  "contactPoint": {
                    "@type": "ContactPoint",
                    "contactType": "Customer Support",
                    "url": "https://www.bullish4ex.site/contact"
                  }
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.bullish4ex.site/#website",
                  "url": "https://www.bullish4ex.site",
                  "name": "Bullish4ex",
                  "publisher": { "@id": "https://www.bullish4ex.site/#organization" },
                  "description": "Skill-based prop firm evaluations and trading challenges for educational purposes."
                },
                {
                  "@type": "EducationalOrganization",
                  "name": "Bullish4ex Trader Evaluation Programs",
                  "url": "https://www.bullish4ex.site",
                  "description": "Educational trading evaluations and simulated accounts designed to help traders demonstrate disciplined risk management."
                }
              ]
            }),
          }}
        />
        {/* Meta Pixel Code */}
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
${META_PIXEL_IDS.map((id) => `fbq('init', '${id}');`).join(" ")}
fbq('track', 'PageView');`,
          }}
        />
        <noscript>
          {META_PIXEL_IDS.map((id) => (
            <img
              key={id}
              height="1"
              width="1"
              style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
              alt=""
            />
          ))}
        </noscript>
        {/* End Meta Pixel Code */}
      </head>
      <body>
        {children}
        <Scripts />
        {/* Zen-try Live Chat Support */}
        <script
          src="https://zen-try.site/widget.js"
          data-workspace-id="ac25e179-9dc5-4bc8-b1d3-8b7648f86a68"
          defer
        />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { pathname } = useLocation();
  useEffect(() => syncAnalytics(pathname), [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
