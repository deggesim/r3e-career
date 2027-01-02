import { useEffect } from "react";
import "./KofiWidget.css";

const SCRIPT = "https://storage.ko-fi.com/cdn/scripts/overlay-widget.js";

type KofiOverlay = {
  draw: (page: string, options: Record<string, string>) => void;
};

/** Loads Ko-fi's overlay script and draws the support button. The script cannot run inline under the app's CSP. */
export const KofiWidget = () => {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => {
      const overlay = (window as unknown as { kofiWidgetOverlay: KofiOverlay })
        .kofiWidgetOverlay;
      overlay.draw("deggesim", {
        type: "floating-chat",
        "floating-chat.donateButton.text": "Support me",
        "floating-chat.donateButton.background-color": "#fcbf47",
        "floating-chat.donateButton.text-color": "#323842",
      });
    };
    document.body.append(script);
    return () => script.remove();
  }, []);

  return null;
};
