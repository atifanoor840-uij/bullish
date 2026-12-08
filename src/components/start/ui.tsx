import type { ReactNode } from "react";

export const Wrap = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto w-full max-w-[78rem] px-4 sm:px-6 ${className}`}>{children}</div>
);

export const btn =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-7 text-base font-semibold whitespace-nowrap transition";
export const btnWhite = `${btn} bg-white text-[#0a0c14] hover:bg-[#d9e3ff]`;
export const btnGlass = `${btn} border border-white/20 bg-black/50 text-white backdrop-blur-md hover:border-white/50`;

export const h2 = "text-4xl leading-[1.06] font-semibold sm:text-5xl lg:text-[3.4rem]";

/** Bento / panel surface. */
export const card = "relative overflow-hidden rounded-2xl border border-white/[0.09] bg-card";

/** Shared link lists point at "/#section" (the main homepage); on this page they stay on the page. */
export const localHref = (href: string) => (href.startsWith("/#") ? href.slice(1) : href);
export const external = (href: string) =>
  href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
