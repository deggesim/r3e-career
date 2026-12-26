import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { AppBridge } from "../shared/contracts";
import { App } from "./App";
import "./tokens.css";

declare global {
  // Declaration merging needs an interface
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    app: AppBridge;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
