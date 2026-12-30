import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router";
import type { AppBridge } from "../shared/contracts";
import { createI18n, resolveSystemLanguage } from "../shared/i18n";
import { App } from "./App";
import "./tokens.css";

declare global {
  /** From package.json, set at build time. */
  const __APP_VERSION__: string;
  // Declaration merging needs an interface
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    app: AppBridge;
  }
}

// Until the first state says which language the player chose
const i18n = createI18n(resolveSystemLanguage(navigator.languages));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </I18nextProvider>
  </StrictMode>,
);
