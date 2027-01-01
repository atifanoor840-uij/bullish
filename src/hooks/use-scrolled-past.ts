import { useEffect, useState } from "react";

/**
 * True once the page is scrolled down by more than `distance` (a CSS length).
 * Watches an invisible marker instead of reading window.scrollY on every scroll event,
 * which forces the browser to lay out the page again and makes scrolling stutter.
 */
export function useScrolledPast(distance: string) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const marker = document.createElement("div");
    marker.setAttribute("aria-hidden", "true");
    marker.style.cssText = `position:absolute;top:0;left:0;width:1px;height:${distance};pointer-events:none;visibility:hidden`;
    document.body.append(marker);
    const io = new IntersectionObserver((entries) => setPast(!entries.at(-1)!.isIntersecting));
    io.observe(marker);
    return () => {
      io.disconnect();
      marker.remove();
    };
  }, [distance]);
  return past;
}
