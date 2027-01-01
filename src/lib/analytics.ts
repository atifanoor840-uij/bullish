/**
 * Google Tag Manager and Microsoft Clarity (heatmaps and session recordings), on public marketing pages only.
 * A new page is not tracked until it is added here. Never add pages that show personal, payment
 * or account data: login, signup, dashboard, admin, certificates.
 */
const GTM_ID = "GTM-K4QMCBC4";
const CLARITY_ID = "102avm1cbht";
const PUBLIC_PAGES = new Set([
  "/",
  "/1-step-challenge",
  "/2-step-challenge",
  "/about",
  "/contact",
  "/faq",
  "/guides",
  "/instant-account",
  "/pay-after-pass",
  "/payouts",
  "/pricing",
  "/risk-disclosure",
  "/rules",
  "/start",
]);

type Clarity = ((...args: unknown[]) => void) & { q?: unknown[] };
declare global {
  interface Window {
    clarity?: Clarity;
    dataLayer?: unknown[];
  }
}

export function isTrackedPage(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return PUBLIC_PAGES.has(path) || path.startsWith("/guides/");
}

const isLiveSite = (host: string) => host === "bullish4ex.site" || host === "www.bullish4ex.site";

function addScript(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

let started = false;
function load() {
  if (started) return;
  started = true;

  // The "gtm.start" event is what fires the Page View triggers in the container.
  (window.dataLayer ??= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
  addScript(`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`);

  const queue: Clarity = (...args) => void (queue.q ??= []).push(args);
  window.clarity ??= queue;
  addScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}

/** Call on every page change. Starts both tools after the page has loaded, so it never slows the first paint. */
export function syncAnalytics(pathname: string): (() => void) | undefined {
  if (!isLiveSite(window.location.hostname)) return;
  if (!isTrackedPage(pathname)) {
    // Came here without a page load (e.g. the Back button): a fresh load ends the tracking.
    if (started) window.location.reload();
    return;
  }
  let timer: number | undefined;
  const start = () => {
    timer = window.setTimeout(load, 2000);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    window.removeEventListener("load", start);
    window.clearTimeout(timer);
  };
}
