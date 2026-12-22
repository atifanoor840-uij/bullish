import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { socials, type SocialName } from "@/lib/site-data";
import { SectionHead } from "./primitives";

const ICONS: Record<SocialName, ReactNode> = {
  Discord: <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />,
  YouTube: <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" />,
  Facebook: <path d="M14 8.5V6.9c0-.8.5-1 .9-1H17V2.1L14 2c-3.3 0-4.1 2.5-4.1 4.1v2.4H7.5v4h2.4V22H14v-9.5h2.9l.5-4z" />,
  Instagram: (
    <g fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.3" />
      <circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none" />
    </g>
  ),
};

function Icon({ name, className }: { name: SocialName; className: string }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>{ICONS[name]}</svg>;
}

const link = (name: SocialName) => ({ href: socials[name], target: "_blank", rel: "noopener noreferrer" });

function SmallCard({ name }: { name: SocialName }) {
  return (
    <a {...link(name)} className="social-link glass flex h-full flex-col items-center justify-center gap-3 px-2 py-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold text-primary-foreground lg:h-14 lg:w-14">
        <Icon name={name} className="h-5 w-5 lg:h-6 lg:w-6" />
      </span>
      <span className="text-xs font-semibold sm:text-base">{name}</span>
    </a>
  );
}

/** Social media row: Discord large in the centre, the others on both sides (below it on phones). */
export function SocialSection() {
  return (
    <section id="community" className="relative py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHead label="Community" title="Follow Bullish4ex" />
        <div className="social-row">
          <SmallCard name="YouTube" />
          <a {...link("Discord")} className="social-discord">
            <Icon name="Discord" className="h-16 w-16 lg:h-24 lg:w-24" />
            <span className="mt-5 text-2xl font-semibold lg:text-3xl">Discord</span>
            <span className="social-join">Join our server<ArrowUpRight className="h-4 w-4" aria-hidden /></span>
          </a>
          <SmallCard name="Facebook" />
          <SmallCard name="Instagram" />
        </div>
      </div>
    </section>
  );
}
