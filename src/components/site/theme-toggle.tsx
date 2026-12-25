import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "bullish:theme";

/** Dark is the default (set on <html> in __root.tsx). Runs in <head> so a saved light choice applies before the first paint. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="light")document.documentElement.removeAttribute("data-site-theme")}catch(e){}`;

const defaultCls =
  "flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-white/[0.05] hover:text-foreground";

/** Light / dark switch for the whole site. The choice is kept in this browser. */
export function ThemeToggle({ className = defaultCls }: { className?: string }) {
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.dataset["siteTheme"] === "dark"), []);
  // Phone browsers tint their toolbar with this colour.
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#070b16" : "#e6eefb");
  }, [dark]);

  const toggle = () => {
    const next = !dark;
    const html = document.documentElement;
    // Switch without colour transitions, so the page changes at once and nothing keeps its old colour.
    html.classList.add("theme-switching");
    if (next) html.dataset["siteTheme"] = "dark";
    else delete html.dataset["siteTheme"];
    requestAnimationFrame(() =>
      requestAnimationFrame(() => html.classList.remove("theme-switching")),
    );
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      // Storage blocked: the choice still applies until reload.
    }
    setDark(next);
  };

  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={className}>
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}
