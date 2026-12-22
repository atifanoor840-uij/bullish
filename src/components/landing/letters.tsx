import type { CSSProperties } from "react";

/** Where each stencil letter is cut: v = vertical cut, h = horizontal cut, at this % of the letter. */
const CUTS: Record<string, [dir: "v" | "h", at: number]> = Object.fromEntries([
  ...[..."OUWMSVQ012356789"].map((c) => [c, ["v", 50]]),
  ...[..."CG"].map((c) => [c, ["v", 52]]),
  ...[..."RFEHNBDPL"].map((c) => [c, ["v", 29]]),
  ["K", ["v", 27]],
  ["T", ["h", 21]],
  ["I", ["h", 52]],
  ...[..."YXJZ"].map((c) => [c, ["h", 50]]),
  ["A", ["h", 62]],
]);

/** One inline-block span per character, so each can be animated (and cut, when `stencil`). */
export function Letters({ text, stencil = false }: { text: string; stencil?: boolean }) {
  return [...text].map((c, i) => {
    const cut = stencil ? CUTS[c.toUpperCase()] : undefined;
    return (
      <span
        key={i}
        className={`et-ch ${cut ? `et-cut-${cut[0]}` : ""}`}
        style={cut && ({ "--cut": `${cut[1]}%` } as CSSProperties)}
      >
        {c === " " ? "\u00a0" : c}
      </span>
    );
  });
}

/** Section title whose last word is in stencil lettering on the landing page (plain text on other pages). */
export function StencilTitle({ text }: { text: string }) {
  const cut = text.lastIndexOf(" ") + 1;
  const word = text.slice(cut);
  return (
    <>
      {text.slice(0, cut)}
      <span className="sr-only">{word}</span>
      <span aria-hidden className="et-stencil whitespace-nowrap">
        <Letters text={word} stencil />
      </span>
    </>
  );
}
