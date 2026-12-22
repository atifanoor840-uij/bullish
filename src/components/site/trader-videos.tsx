import { useState } from "react";
import { Play } from "lucide-react";
import { StencilTitle } from "@/components/landing/letters";
import { trackCustomPixel } from "@/lib/metaPixel";
import { traderVideos } from "@/lib/site-data";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Trader video reviews. Only posters load with the page; a video is fetched when someone presses play. */
export function TraderVideos() {
  // One video at a time: starting another unmounts (and so stops) the current one.
  const [playing, setPlaying] = useState<number | null>(null);
  return (
    <section id="reviews" className="scroll-mt-24 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5">
        <h2 className="text-balance text-center text-4xl leading-[1.08] font-semibold tracking-tight md:text-5xl"><StencilTitle text="Hear it from Bullish4ex traders" /></h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-base text-muted-foreground">
          Traders talk about how they trade, manage risk and take on challenges.
        </p>
      </div>
      <ul className="no-scrollbar mx-auto mt-10 flex max-w-7xl snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 lg:grid lg:grid-cols-5 lg:gap-4">
        {traderVideos.map((v, i) => (
          <li key={v.src} className="relative aspect-[3/4] w-[70vw] max-w-[17rem] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-card lg:w-auto lg:max-w-none">
            {playing === i ? (
              <video
                src={v.src}
                poster={v.poster}
                controls
                autoPlay
                playsInline
                onEnded={() => setPlaying(null)}
                className="h-full w-full bg-black object-cover"
              />
            ) : (
              <button
                type="button"
                aria-label={`Play trader review ${i + 1}, ${clock(v.seconds)}`}
                onClick={() => {
                  setPlaying(i);
                  trackCustomPixel("TraderVideoPlay", { video: i + 1 });
                }}
                className="group block h-full w-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
              >
                <img src={v.poster} alt="" width={540} height={720} loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-black transition group-hover:scale-105">
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                </span>
                <span className="absolute right-3 bottom-3 rounded-md bg-black/60 px-2 py-1 text-xs font-semibold text-white tabular-nums">{clock(v.seconds)}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
