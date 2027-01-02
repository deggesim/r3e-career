import { useEffect, useState } from "react";

const SCRIPT = "https://storage.ko-fi.com/cdn/widget/Widget_2.js";

type KofiButtonScript = {
  init: (text: string, color: string, id: string) => void;
  getHTML: () => string;
};

/** Ko-fi's button. Its own `draw` uses `document.write`, which does nothing after the page has loaded. */
export const KofiButton = () => {
  const [html, setHtml] = useState("");

  useEffect(() => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => {
      const { kofiwidget2 } = window as unknown as {
        kofiwidget2: KofiButtonScript;
      };
      kofiwidget2.init("Overtake button", "#f4f6f1", "C1C11UJY38");
      setHtml(kofiwidget2.getHTML());
    };
    document.body.append(script);
    return () => script.remove();
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
};
