import { useId } from "react";
import { cx } from "./ui";

/** [background, face, muzzle, horns] */
const COLOURS = [
  ["#cfe0ff", "#0b1b3f", "#9dbbf0", "#0057ff"],
  ["#0057ff", "#ffffff", "#cfe0ff", "#0b1b3f"],
  ["#0b1b3f", "#5b93ff", "#dce7fd", "#ffffff"],
  ["#bfe9dc", "#04664b", "#a5dccb", "#0b1b3f"],
  ["#9dbbf0", "#17409c", "#dce7fd", "#ffffff"],
  ["#ffe2b8", "#0b1b3f", "#f5c27a", "#b45309"],
] as const;
const EXTRAS = ["none", "glasses", "headphones", "cap"] as const;

/** Small stable hash, so a user always gets the same avatar. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Round bull avatar drawn from the user's id (traders do not upload photos). */
export function UserAvatar({ seed, className = "size-10" }: { seed: string; className?: string }) {
  const clip = useId();
  const h = hash(seed);
  const [bg, face, muzzle, horn] = COLOURS[h % COLOURS.length]!;
  const extra = EXTRAS[Math.floor(h / COLOURS.length) % EXTRAS.length]!;
  // Eyes sit on the face, nostrils and mouth on the muzzle: each needs the opposite tone.
  const eyes = face === "#ffffff" ? "#0b1b3f" : "#ffffff";
  const lines = face === "#ffffff" ? "#0b1b3f" : face;
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cx("shrink-0", className)}>
      <clipPath id={clip}>
        <circle cx="24" cy="24" r="24" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="48" height="48" fill={bg} />
        <path d="M10 48c1-7 6-10 14-10s13 3 14 10z" fill={face} opacity=".55" />
        <path
          d="M16.5 17.500C10 18 6.5 13.5 7.5 7c2.5 4 6 5.5 11 5.500zM31.5 17.500C38 18 41.5 13.5 40.5 7c-2.5 4-6 5.5-11 5.500z"
          fill={horn}
        />
        <path
          d="M14.5 20c-4-1.5-7.5-.5-8.5 1.5 1.5 3 5 4 9 3zM33.5 20c4-1.5 7.5-.5 8.5 1.5-1.5 3-5 4-9 3z"
          fill={face}
        />
        <path
          d="M24 11c7 0 10.5 4 10.5 10 0 5-1.5 8-2.5 11-1 4-4 7-8 7s-7-3-8-7c-1-3-2.5-6-2.5-11 0-6 3.5-10 10.5-10z"
          fill={face}
        />
        <ellipse cx="24" cy="32.5" rx="8.2" ry="6.3" fill={muzzle} />
        <g fill={lines}>
          <circle cx="21" cy="31.5" r="1.2" />
          <circle cx="27" cy="31.5" r="1.2" />
        </g>
        <path
          d="M21 35.300c1.8 1.5 4.2 1.5 6 0"
          fill="none"
          stroke={lines}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <g fill={eyes}>
          <circle cx="19.3" cy="22" r="1.7" />
          <circle cx="28.7" cy="22" r="1.7" />
        </g>
        {extra === "glasses" && (
          <g fill="none" stroke={horn} strokeWidth="1.5">
            <circle cx="19.3" cy="22" r="3.7" />
            <circle cx="28.7" cy="22" r="3.7" />
            <path d="M23 22h2" />
          </g>
        )}
        {extra === "headphones" && (
          <g>
            <path d="M12.5 22C12 4.5 36 4.5 35.5 22" fill="none" stroke={horn} strokeWidth="2.2" />
            <rect x="10" y="19.5" width="4.6" height="8" rx="2.3" fill={horn} />
            <rect x="33.4" y="19.5" width="4.6" height="8" rx="2.3" fill={horn} />
          </g>
        )}
        {extra === "cap" && (
          <path
            d="M14 16.500C14 9 34 9 34 16.500c3 .3 5 1 6 2.2-9-1.7-18-1.7-26.5 0z"
            fill={horn}
          />
        )}
      </g>
    </svg>
  );
}
