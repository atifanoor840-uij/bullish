import { useEffect, useState } from "react";
import { Check, Gift, Menu, Timer, X } from "lucide-react";
import { assurances, navLinks, stats } from "@/lib/site-data";
import { assets, changePct, fmtPrice, getQuote, useQuotes } from "@/lib/live-prices";
import { Logo } from "@/components/site/primitives";
import { bogoHeadline } from "@/lib/offers";
import { useCatalog } from "./catalog";
import { Wrap, btnGlass, btnWhite, external, localHref } from "./ui";

export function StartNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-background/85 backdrop-blur-xl">
      <Wrap className="flex h-[4.25rem] items-center gap-9">
        <Logo href="#top" />
        <nav className="hidden items-center gap-7 lg:flex">
          {/* No room for every link on small laptops; the phone menu has them all. */}
          {navLinks.filter((l) => l.href !== "/confused").map((l) => (
            <a
              key={l.href}
              href={localHref(l.href)}
              {...external(l.href)}
              className="text-[15px] font-medium text-white/85 transition hover:text-white"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-6 text-[15px] font-medium lg:flex">
          <a href="#faq" className="text-white/85 hover:text-white">
            FAQ
          </a>
          <a href="/login" className="text-white/85 hover:text-white">
            Log in
          </a>
          <a href="#challenges" className={`${btnWhite} !min-h-10 !px-4 !text-[15px]`}>
            Start evaluation
          </a>
        </div>
        <button
          className="-mr-2 ml-auto p-2 lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </Wrap>
      {open && (
        <div className="absolute inset-x-0 top-full border-b border-white/10 bg-background px-4 pb-6 lg:hidden">
          {[...navLinks, { label: "FAQ", href: "#faq" }].map((l) => (
            <a
              key={l.href}
              href={localHref(l.href)}
              {...external(l.href)}
              onClick={() => setOpen(false)}
              className="block border-b border-white/[0.07] py-3.5 font-medium"
            >
              {l.label}
            </a>
          ))}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <a href="/login" className={`${btnGlass} !px-3`}>
              Log in
            </a>
            <a href="#challenges" onClick={() => setOpen(false)} className={`${btnWhite} !px-3`}>
              Start evaluation
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

/** Time left until `until`; null before hydration, without a date, or once it has passed. */
function useCountdown(until: string | undefined) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = until && now ? Math.floor((new Date(until).getTime() - now) / 1000) : 0;
  if (left <= 0) return null;
  return [
    ["Days", Math.floor(left / 86400)],
    ["Hours", Math.floor(left / 3600) % 24],
    ["Min", Math.floor(left / 60) % 60],
    ["Sec", left % 60],
  ] as const;
}

/** Current promotion, straight from the CRM. The space is reserved so the hero does not jump. */
function OfferCard() {
  const catalog = useCatalog();
  const { bogo, coupon } = catalog ?? {};
  const time = useCountdown(coupon?.expiresAt ?? bogo?.expiresAt);
  if (!catalog) return <div className="mx-auto mt-6 h-[9.2rem] max-w-[40rem]" />;
  if (!bogo && !coupon) return null;
  return (
    <a
      href="#challenges"
      className="mx-auto mt-6 block max-w-[40rem] overflow-hidden rounded-2xl border border-[#5b8bff]/40 bg-[#0b1a4d]/70 text-left backdrop-blur-xl transition hover:border-[#5b8bff]"
    >
      <div className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 max-sm:hidden">
          <Gift className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-semibold sm:text-2xl">
            {bogo
              ? bogoHeadline(catalog.offers.filter((o) => o.type === "bogo"))
              : "Limited-time discount"}
          </span>
          <span className="mt-0.5 block text-sm text-[#a9c1ff] sm:text-base">
            {coupon ? `Code ${coupon.code} is applied for you` : "On selected programs"}
          </span>
        </span>
        {coupon && (
          <span className="shrink-0 border-l border-white/15 pl-4 text-center sm:pl-6">
            <span className="block text-sm font-medium">Up to</span>
            <span className="block text-2xl leading-none font-bold text-offer sm:text-[2.5rem]">
              {coupon.discountPercent}% OFF
            </span>
          </span>
        )}
      </div>
      {time && (
        <div className="flex items-center justify-center gap-3 border-t border-white/10 bg-black/20 py-2.5 sm:gap-5">
          <Timer className="h-5 w-5 text-[#a9c1ff]" aria-hidden />
          {time.map(([label, v]) => (
            <span key={label} className="flex items-baseline gap-1 text-sm text-[#a9c1ff]">
              <span className="text-xl font-bold text-white tabular-nums">
                {String(v).padStart(2, "0")}
              </span>
              {label}
            </span>
          ))}
        </div>
      )}
    </a>
  );
}

function Ticker() {
  const quotes = useQuotes();
  return (
    <div className="flex items-center border-t border-white/10">
      <span className="flex shrink-0 items-center gap-2.5 py-3.5 pr-4 pl-5 text-sm font-semibold">
        <span className="live-dot" /> Markets
      </span>
      <div className="mask-fade-x min-w-0 flex-1 overflow-hidden">
        <div className="marquee" style={{ ["--marquee-duration" as string]: "70s" }}>
          {[...assets, ...assets].map((a, i) => {
            const q = getQuote(quotes, a.symbol);
            const c = changePct(q);
            return (
              <span
                key={i}
                aria-hidden={i >= assets.length}
                className="flex items-center gap-2.5 border-r border-white/10 px-5 text-sm whitespace-nowrap tabular-nums"
              >
                <span className="font-semibold">{a.symbol}</span>
                <span className="text-white/75">{fmtPrice(a.symbol, q.price)}</span>
                <span className={c >= 0 ? "text-offer" : "text-loss"}>
                  {c >= 0 ? "+" : ""}
                  {c.toFixed(2)}%
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const STAT_LABELS = ["members", "simulated rewards paid", "instruments", "countries"];

export function StartHero() {
  return (
    <section className="relative isolate overflow-hidden">
      <img
        src="/start/hero.webp"
        alt=""
        width={2040}
        height={1190}
        fetchPriority="high"
        className="absolute inset-0 -z-10 h-full w-full object-cover max-md:object-[16%_50%]"
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_45%_60%_at_50%_40%,rgba(5,6,14,0.75),transparent),linear-gradient(to_bottom,rgba(8,9,15,0.35),transparent_25%,transparent_60%,var(--background)_97%)]" />

      <Wrap className="flex flex-col pt-16 pb-10 text-center md:min-h-[calc(100svh-4.25rem)] md:pt-12 md:pb-12">
        <div className="md:my-auto">
          <h1 className="text-[2.9rem] leading-[1.04] font-semibold sm:text-7xl lg:text-[5.6rem]">
            <span className="block font-normal text-white/75">Prove your skills</span>
            <span className="block">Trade with clear rules</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/80 sm:text-xl">
            Evaluations on simulated accounts up to{" "}
            <span className="font-semibold text-[#8fb0ff]">$200K</span>, with{" "}
            <span className="font-semibold text-[#8fb0ff]">no time limits</span>.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="#challenges" className={`${btnWhite} min-h-14 sm:!px-10`}>
              Start evaluation
            </a>
            <a href="#how" className={`${btnGlass} min-h-14`}>
              How it works
            </a>
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-white/80">
            {assurances.map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-offer" aria-hidden /> {a}
              </li>
            ))}
          </ul>
          <OfferCard />
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border border-white/15 bg-[#080c1c]/70 text-left backdrop-blur-xl">
          <dl className="grid grid-cols-2 gap-y-4 px-5 py-4 md:flex md:justify-between md:px-8">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className="flex flex-col-reverse md:flex-row-reverse md:items-baseline md:gap-2"
              >
                <dt className="text-sm text-white/70">{STAT_LABELS[i] ?? s.label}</dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {s.prefix}
                  {s.value.toFixed(s.decimals)}
                  {s.suffix}
                </dd>
              </div>
            ))}
          </dl>
          <Ticker />
        </div>
      </Wrap>
    </section>
  );
}
