import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";

/** Only in the built app: the dev server needs inline scripts and a web socket. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: "default-src 'self'",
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
