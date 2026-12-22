import { useEffect } from "react";

/**
 * The Zen-try chat widget (loaded in __root.tsx) floats promo and welcome cards over the bottom of the
 * screen, covering the Pay / Sign up buttons. Hide only those cards while the calling page is mounted;
 * the chat button keeps working. `lift` (px) also raises the button on phones, above fixed bottom bars.
 * The widget loads late and may re-render, hence the interval.
 */
export function useHideChatOffer(lift = 0) {
  useEffect(() => {
    const ID = "hide-chat-offer";
    const root = () => document.getElementById("zentry-widget-root")?.shadowRoot;
    const hide = () => {
      const shadow = root();
      if (!shadow || shadow.getElementById(ID)) return;
      const style = document.createElement("style");
      style.id = ID;
      style.textContent =
        "#chatifyOffer,#chatifyMessagePopup{display:none!important}" +
        (lift ? `@media(max-width:1023px){#chatifyLauncherBtn{bottom:calc(${lift}px + env(safe-area-inset-bottom))!important}}` : "");
      shadow.appendChild(style);
    };
    hide();
    const timer = setInterval(hide, 300);
    return () => {
      clearInterval(timer);
      root()?.getElementById(ID)?.remove();
    };
  }, [lift]);
}
