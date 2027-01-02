import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";
import { version } from "./package.json";

/** Pictures of cars and tracks: the first address redirects to the second. */
const IMAGES =
  "img-src 'self' https://game.raceroom.com https://game.raceroomracing.com https://storage.ko-fi.com";

/** The Ko-fi support widget: its script, its overlay frame and its requests. */
const KOFI = "https://storage.ko-fi.com https://ko-fi.com";

/** The dev server also needs React refresh's inline script and Vite's inline styles. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  transformIndexHtml: (_html, { server }) => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: server
          ? `default-src 'self'; ${IMAGES}; script-src 'self' 'unsafe-inline' ${KOFI}; style-src 'self' 'unsafe-inline' ${KOFI}; frame-src ${KOFI}; connect-src 'self' ${KOFI}`
          : `default-src 'self'; ${IMAGES}; script-src 'self' ${KOFI}; style-src 'self' 'unsafe-inline' ${KOFI}; frame-src ${KOFI}; connect-src 'self' ${KOFI}`,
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
  renderer: {
    plugins: [react(), contentSecurityPolicy],
    define: { __APP_VERSION__: JSON.stringify(version) },
  },
});
