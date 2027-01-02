/** "Every Trade" landing page: hero, TRADING collage and Get Funded marquee. Styles in every-trade.css, motion in motion.ts. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/site/primitives";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { trackCustomPixel } from "@/lib/metaPixel";
import { navLinks, traderVideos } from "@/lib/site-data";
import { Letters, StencilTitle } from "./letters";
import { HERO_IMG, PHOTOS, type PhotoName } from "./media";
import { startLanding } from "./motion";

const external = (href: string) =>
  href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};

/** Decorative photo that fills its box; the crop per photo is set in every-trade.css. */
function Photo({ name }: { name: PhotoName }) {
  return (
    <img
      src={PHOTOS[name]}
      alt=""
      loading="lazy"
      decoding="async"
      className={`et-photo et-photo-${name}`}
    />
  );
}

/* ---------------- Page shell ---------------- */

/** Runs before first paint: hides what will be animated, and shows it all after 6s if the app script never starts. */
const BOOT = `(function(h){h.classList.add("js");setTimeout(function(){h.dataset.etLive||h.classList.add("et-show")},6000)})(document.documentElement)`;

export function EveryTradePage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => startLanding(root.current!), []);
  return (
    <div ref={root} className="blue-theme et-page et-landing">
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      {children}
    </div>
  );
}

/* ---------------- Hero ---------------- */

const link = (label: string) => navLinks.find((l) => l.label === label)!;
const leftLinks = [link("Pricing"), link("Rules"), link("Payouts"), link("Markets")];
const rightLinks = [link("I'm Confused"), { label: "Contact", href: "/contact" }];
const menuLinks = [
  ...navLinks,
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "/contact" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Login", href: "/login" },
];

function NavLink({ label, href }: { label: string; href: string }) {
  return (
    <a href={href} {...external(href)}>
      {label}
    </a>
  );
}

/** Round lock button that opens the full menu (the only navigation on phones besides the first two links). */
function LockMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return (
    <div ref={box} className="et-lock-box">
      <button
        type="button"
        className="et-lock"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="et-menu"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.4" aria-hidden>
          <rect x="3" y="7" width="10" height="7.5" rx="2" />
          <path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2" />
          <circle cx="8" cy="10.8" r=".9" fill="#fff" stroke="none" />
        </svg>
      </button>
      {open && (
        <div
          id="et-menu"
          className="et-menu"
          onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}
        >
          {menuLinks.map((l) => (
            <NavLink key={l.label} {...l} />
          ))}
          <a href="#challenges" className="et-pill">
            Start challenge
          </a>
        </div>
      )}
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Hero card that plays the first trader review in a dialog. */
function VideoCard() {
  const review = traderVideos[0]!;
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="et-video et-hide"
        aria-label={`Play trader review, ${clock(review.seconds)}`}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          trackCustomPixel("TraderVideoPlay", { video: 1 });
        }}
      >
        <Photo name="video" />
        <span className="et-play">
          <svg viewBox="0 0 12 14" aria-hidden>
            <path d="M0 0 12 7 0 14Z" fill="#fff" />
          </svg>
        </span>
      </button>
      <dialog
        ref={dialog}
        className="et-dialog"
        aria-label="Trader review"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        {open && <video src={review.src} poster={review.poster} controls autoPlay playsInline />}
        <button type="button" className="et-pill" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}

export function EveryTradeHero() {
  return (
    <section className="et-hero">
      <div className="et-panel">
        <svg
          className="et-rays et-hide"
          viewBox="0 0 1408 924"
          preserveAspectRatio="none"
          aria-hidden
        >
          {["0,300", "0,470", "90,924", "1408,300", "1408,470", "1318,924"].map((p) => (
            <path
              key={p}
              d={`M704,610L${p}`}
              stroke="#fff"
              strokeOpacity=".75"
              strokeWidth="1.1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="et-figure-wrap">
          <div className="et-figure et-hide">
            <img src={HERO_IMG} width={1200} height={2000} alt="" fetchPriority="high" />
          </div>
        </div>

        <svg className="et-notch" viewBox="0 0 560 61" preserveAspectRatio="none" aria-hidden>
          <path d="M0 0 C34 0 46 6 60 22 L78 44 C88 56 98 61 116 61 L444 61 C462 61 472 56 482 44 L500 22 C514 6 526 0 560 0 Z" />
        </svg>
        <a href="/" className="et-logo" aria-label="Bullish 4ex home">
          <LogoMark className="et-logo-mark" />
          BULLISH4EX
        </a>
        <nav className="et-nav et-nav-left et-hide" aria-label="Main">
          {leftLinks.map((l) => (
            <NavLink key={l.label} {...l} />
          ))}
        </nav>
        <nav className="et-nav et-nav-right et-hide" aria-label="Account">
          {rightLinks.map((l) => (
            <NavLink key={l.label} {...l} />
          ))}
          <a href="/login" className="et-pill et-signin">
            SIGN&nbsp; IN / UP
          </a>
          <ThemeToggle className="et-theme" />
          <LockMenu />
        </nav>

        <h1 className="et-h1">
          <span className="et-line et-wipe" aria-hidden>
            <Letters text="PROVE YOUR SKILL ON A" />
          </span>
          <span className="et-line et-wipe" aria-hidden>
            <Letters text="SIMULATED " />
            <span className="et-stencil">
              <Letters text="$200K" stencil />
            </span>
          </span>
          <span className="sr-only">Prove your trading discipline on a simulated account up to $200K</span>
        </h1>
        <div className="et-ctas et-hide">
          <a href="#challenges" className="et-pill">
            START CHALLENGE
          </a>
          <a href="#compare" className="et-pill et-pill-light">
            COMPARE PROGRAMS
          </a>
        </div>

        <div className="et-avatars et-hide" aria-hidden>
          <Photo name="avatar1" />
          <Photo name="avatar2" />
          <Photo name="avatar3" />
        </div>
        <p className="et-copy et-hide">
          A skill-based evaluation on a simulated account. Follow clear risk rules, with no time limit.
        </p>
        <VideoCard />
      </div>
    </section>
  );
}

/* ---------------- TRADING collage ---------------- */

export function TradingCollage() {
  return (
    <section className="et-collage">
      <div className="et-panel">
        <div className="et-frame">
          <div className="et-side et-side-left et-hide">
            <Photo name="left" />
          </div>
          <div className="et-side et-side-right et-hide">
            <Photo name="right" />
          </div>
          <p className="et-word et-hide" aria-hidden>
            TRADING
          </p>
          <div className="et-centre">
            <div className="et-centre-photo et-hide">
              <Photo name="centre" />
            </div>
          </div>
          <p className="et-para et-para-top et-hide">
            Clear rules and a dashboard that shows your targets, limits and payout requirements in
            one place
          </p>
          <p className="et-para et-para-bottom et-hide">
            Built for traders who plan every entry and respect every stop.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Get Funded marquee ---------------- */

function Row({ text }: { text: string }) {
  return (
    <p className="et-row" aria-hidden>
      {Array.from({ length: 6 }, (_, copy) => (
        <span key={copy}>
          {text.split(" ").map((word) => (
            <span key={word}>
              <Letters text={word} stencil />
              <i className="et-gap" />
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}

export function FundedMarquee() {
  return (
    <section className="et-marquee">
      <div className="et-panel">
        <Row text="GET FUNDED FOR" />
        <Row text="YOUR NEXT CHALLENGE" />
        <a
          href="#challenges"
          className="et-card"
          aria-label="Start challenge. Level up: become a funded trader today"
        >
          <span className="et-looks">
            {(["look1", "look2", "look3", "look4"] as const).map((n) => (
              <span key={n} className="et-look">
                <Photo name={n} />
              </span>
            ))}
          </span>
          <span className="et-arch" />
          <span className="et-card-head" aria-hidden>
            <span className="et-tag et-hide">LEVEL UP</span>
            <span className="et-card-title">
              <span className="et-line et-wipe">
                <Letters text="BECOME A FUNDED" />
              </span>
              <span className="et-line et-wipe">
                <span className="et-stencil">
                  <Letters text="TRADER" stencil />
                </span>
                <Letters text=" TODAY" />
              </span>
            </span>
          </span>
          <span className="et-card-cta" aria-hidden>
            Start challenge <ArrowRight />
          </span>
        </a>
      </div>
    </section>
  );
}
