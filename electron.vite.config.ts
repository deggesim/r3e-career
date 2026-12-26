import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";

/** The dev server also needs React refresh's inline script and Vite's inline styles. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  transformIndexHtml: (_html, { server }) => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: server
          ? "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'"
          : "default-src 'self'",
      },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  main: {},
  // A sandboxed preload script must be CommonJS
  preload: {
    build: {
      rollupOptions: { output: { format: "cjs", entryFileNames: "index.cjs" } },
    },
  },
  renderer: { plugins: [react(), contentSecurityPolicy] },
});
