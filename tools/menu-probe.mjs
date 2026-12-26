#!/usr/bin/env node
/**
 * menu-probe: explores the RaceRoom web menu through the Chromium debugger
 * that the game opens when it is started with `-webdev`.
 *
 *   node tools/menu-probe.mjs                    snapshot of the current screen
 *   node tools/menu-probe.mjs --record           log what happens while YOU use the menu
 *   node tools/menu-probe.mjs --record --trace   also log calls to the native game bridge
 *
 * Options: --port <n> (default 8080), --out <dir> (default: current directory)
 *
 * The probe never clicks, submits or writes game files. `--record` adds passive
 * listeners to the page and `--trace` temporarily wraps bridge functions; both
 * are undone on Ctrl+C, or by restarting the game.
 *
 * No dependencies. Requires Node 22+ (global fetch and WebSocket).
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const HELP = `Uso: node tools/menu-probe.mjs [--record [--trace]] [--port 8080] [--out cartella]

  (nessuna opzione)  fotografa la schermata del menu aperta in questo momento
  --record           registra click, rete e cambi schermata mentre usi il menu (Ctrl+C per finire)
  --trace            con --record: registra anche le chiamate al bridge nativo del gioco`;

let args;
try {
  ({ values: args } = parseArgs({
    options: {
      record: { type: "boolean", default: false },
      trace: { type: "boolean", default: false },
      port: { type: "string", default: "8080" },
      out: { type: "string", default: "." },
      help: { type: "boolean", short: "h", default: false },
    },
  }));
} catch (error) {
  fail(`${error.message}\n\n${HELP}`);
}
if (args.help) {
  console.log(HELP);
  process.exit(0);
}
if (typeof WebSocket === "undefined")
  fail(`Serve Node 22 o successivo (qui c'è ${process.version}).`);
if (args.trace && !args.record)
  fail("--trace funziona solo insieme a --record.");
if (!/^\d+$/.test(args.port)) fail(`Porta non valida: ${args.port}`);

const RUN_ID = Date.now().toString(36);
const STAMP = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const MARKER = "__r3eProbe__";

function fail(message) {
  console.error(message);
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Redaction: reports are meant to be shared, so credentials never reach disk
// ---------------------------------------------------------------------------

// `sid` must stand alone, otherwise it would also hide `classId`.
const SENSITIVE =
  "token|secret|passw|pwd|auth(?!or)|cookie|ticket|api[-_]?key|signature|csrf|xsrf|jwt|bearer|session[-_]?(?:id|key)|(?<![a-z])sid(?![a-z])|e-?mail|steam[-_]?id";
const KEY_VALUE = new RegExp(
  // key (optionally quoted, optionally inside escaped JSON), separator, value
  String.raw`(\\*["']?\b[\w.-]*(?:${SENSITIVE})[\w-]*\\*["']?\s*[:=]\s*)(\\+"(?:(?!\\+").)*\\+"|"(?:[^"\\]|\\.)*"|'[^']*'|(?!true\b|false\b|null\b)[^\s,&;{}[\]"'\\]+)`,
  "gi",
);

function redact(text) {
  return text
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, "$1 [REDACTED]")
    .replace(KEY_VALUE, "$1[REDACTED]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[REDACTED]")
    .replace(/\b[0-9a-f]{32,}\b/gi, "[REDACTED]")
    .replace(
      /\b(?=[\w-]*\d)(?=[\w-]*[A-Z])(?=[\w-]*[a-z])[\w-]{40,}\b/g,
      "[REDACTED]",
    );
}

function redactDeep(value) {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(redactDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, redactDeep(item)]),
    );
  }
  return value;
}

/** Redact first, truncate after: a cut-off token would no longer match. */
function clip(text, max = 4000) {
  const safe = redact(String(text ?? ""));
  return safe.length > max
    ? `${safe.slice(0, max)}… [+${safe.length - max} caratteri]`
    : safe;
}

// ---------------------------------------------------------------------------
// Code that runs INSIDE the menu page.
// The game's Chromium may be old: stay within ES2017 (no ?., ??, object spread).
// ---------------------------------------------------------------------------

function pageLib() {
  // Enumerable functions every Chromium window has; anything else is the menu's or the game's.
  const STANDARD = new Set(
    (
      "alert atob blur btoa cancelAnimationFrame cancelIdleCallback captureEvents clearInterval clearTimeout close " +
      "confirm createImageBitmap fetch fetchLater find focus getComputedStyle getMatchedCSSRules getScreenDetails " +
      "getSelection matchMedia moveBy moveTo open openDatabase postMessage print prompt queryLocalFonts queueMicrotask " +
      "releaseEvents reportError requestAnimationFrame requestIdleCallback requestResize resizeBy resizeTo scroll scrollBy scrollTo " +
      "setInterval setTimeout showDirectoryPicker showOpenFilePicker showSaveFilePicker stop structuredClone " +
      "webkitCancelAnimationFrame webkitRequestAnimationFrame webkitRequestFileSystem webkitResolveLocalFileSystemURL " +
      "chrome"
    ).split(" "),
  );

  function isNative(fn) {
    try {
      return (
        Function.prototype.toString.call(fn).indexOf("[native code]") !== -1
      );
    } catch (e) {
      return false;
    }
  }

  function describeMembers(object) {
    const members = [];
    const seen = new Set(
      typeof object === "function"
        ? ["length", "name", "prototype", "arguments", "caller"]
        : [],
    );
    let level = object;
    for (
      let depth = 0;
      level &&
      level !== Object.prototype &&
      level !== Function.prototype &&
      depth < 4;
      depth++
    ) {
      for (const key of Object.getOwnPropertyNames(level)) {
        if (seen.has(key) || key === "constructor") continue;
        seen.add(key);
        // Descriptors only: reading the property could trigger a getter with side effects.
        const descriptor = Object.getOwnPropertyDescriptor(level, key);
        const isValue = descriptor && "value" in descriptor;
        const type = isValue ? typeof descriptor.value : "accessor";
        members.push({
          name: key,
          type: type,
          native: type === "function" && isNative(descriptor.value),
          args: type === "function" ? descriptor.value.length : undefined,
        });
        if (members.length >= 80) return members;
      }
      level = Object.getPrototypeOf(level);
    }
    return members;
  }

  /** Globals added by the menu or injected by the game, never the standard ones. */
  function customGlobals() {
    const found = [];
    for (const name of Object.getOwnPropertyNames(window)) {
      if (STANDARD.has(name) || name === "__r3eProbeState") continue;
      try {
        const descriptor = Object.getOwnPropertyDescriptor(window, name);
        // Standard constructors are non-enumerable and standard attributes are native accessors.
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor))
          continue;
        const value = descriptor.value;
        const type = typeof value;
        if (value === null || (type !== "function" && type !== "object"))
          continue;
        if (value === window || value instanceof Node) continue;
        found.push({
          name: name,
          type: Array.isArray(value) ? "array" : type,
          native: type === "function" && isNative(value),
          args: type === "function" ? value.length : undefined,
          members: Array.isArray(value) ? [] : describeMembers(value),
        });
      } catch (e) {
        found.push({
          name: name,
          type: "unreadable",
          native: false,
          members: [],
        });
      }
    }
    return found;
  }

  function selectorFor(element) {
    const parts = [];
    let node = element;
    while (node && node.nodeType === 1 && parts.length < 5) {
      const tag = node.tagName.toLowerCase();
      if (node.id) {
        parts.unshift("#" + CSS.escape(node.id));
        break;
      }
      const testId =
        node.getAttribute("data-testid") ||
        node.getAttribute("data-id") ||
        node.getAttribute("name");
      if (testId) {
        const attr = node.getAttribute("data-testid")
          ? "data-testid"
          : node.getAttribute("data-id")
            ? "data-id"
            : "name";
        parts.unshift(tag + "[" + attr + "=" + JSON.stringify(testId) + "]");
        break;
      }
      let part = tag;
      const classes = Array.from(node.classList).slice(0, 2);
      if (classes.length)
        part +=
          "." +
          classes
            .map(function (name) {
              return CSS.escape(name);
            })
            .join(".");
      if (node.parentElement) {
        const sameTag = Array.from(node.parentElement.children).filter(
          function (sibling) {
            return sibling.tagName === node.tagName;
          },
        );
        if (sameTag.length > 1)
          part += ":nth-of-type(" + (sameTag.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(" > ");
  }

  function valueOf(element) {
    const tag = element.tagName;
    if (tag === "SELECT") {
      const option = element.options[element.selectedIndex];
      return {
        value: element.value,
        label: option ? option.text : undefined,
        options: element.options.length,
      };
    }
    if (tag !== "INPUT" && tag !== "TEXTAREA") return undefined;
    if (element.type === "checkbox" || element.type === "radio")
      return { checked: element.checked, value: element.value };
    if (element.type === "range" || element.type === "number")
      return { value: element.value, min: element.min, max: element.max };
    // Free text may hold personal data: report its length only.
    return { length: element.value.length };
  }

  function describe(element) {
    const label =
      element.getAttribute("aria-label") ||
      element.innerText ||
      element.title ||
      element.getAttribute("alt") ||
      "";
    return {
      tag: element.tagName.toLowerCase(),
      type: element.type || element.getAttribute("role") || undefined,
      text: label.trim().replace(/\s+/g, " ").slice(0, 80),
      selector: selectorFor(element),
      disabled:
        element.disabled === true ||
        element.getAttribute("aria-disabled") === "true" ||
        undefined,
      value: valueOf(element),
    };
  }

  function controls() {
    const explicit =
      "a,button,input,select,textarea,[role=button],[role=tab],[role=option],[role=slider],[role=checkbox],[onclick],[ng-click]";
    const found = [];
    const roots = [document];
    let scanned = 0;
    while (roots.length && found.length < 300) {
      const elements = roots.shift().querySelectorAll("*");
      for (
        let i = 0;
        i < elements.length && scanned < 8000 && found.length < 300;
        i++, scanned++
      ) {
        const element = elements[i];
        if (element.shadowRoot) roots.push(element.shadowRoot);
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden") continue;
        // Game menus often use plain divs: a pointer cursor that starts here marks a clickable one.
        const parent = element.parentElement;
        const startsPointer =
          style.cursor === "pointer" &&
          (!parent || getComputedStyle(parent).cursor !== "pointer");
        if (element.matches(explicit) || startsPointer)
          found.push(describe(element));
      }
    }
    return found;
  }

  function frameworks() {
    const found = [];
    const has = function (test, name) {
      try {
        if (test()) found.push(name);
      } catch (e) {
        /* not present */
      }
    };
    has(
      function () {
        return window.jQuery;
      },
      "jQuery " +
        (window.jQuery && window.jQuery.fn ? window.jQuery.fn.jquery : ""),
    );
    has(
      function () {
        return window.angular;
      },
      "AngularJS " +
        (window.angular && window.angular.version
          ? window.angular.version.full
          : ""),
    );
    has(function () {
      return document.querySelector("[ng-version]");
    }, "Angular");
    has(function () {
      return window.Vue || document.querySelector("[data-v-app]");
    }, "Vue");
    has(function () {
      return window.Backbone;
    }, "Backbone");
    has(function () {
      return window.ko;
    }, "Knockout");
    has(function () {
      return Array.from(document.querySelectorAll("body, body *"))
        .slice(0, 500)
        .some(function (element) {
          return Object.keys(element).some(function (key) {
            return /^(__react|_reactRoot)/.test(key);
          });
        });
    }, "React");
    return found.map(function (name) {
      return name.trim();
    });
  }

  function storageKeys(name) {
    try {
      return Object.keys(window[name]);
    } catch (e) {
      return [];
    }
  }

  return {
    isNative: isNative,
    describe: describe,
    controls: controls,
    customGlobals: customGlobals,
    inventory: function () {
      return {
        url: location.href,
        title: document.title,
        userAgent: navigator.userAgent,
        viewport: innerWidth + "x" + innerHeight,
        frameworks: frameworks(),
        globals: customGlobals(),
        controls: controls(),
        scripts: Array.from(document.scripts).map(function (script) {
          return script.src || "[inline, " + script.text.length + " caratteri]";
        }),
        iframes: Array.from(document.querySelectorAll("iframe")).map(
          function (frame) {
            return frame.src;
          },
        ),
        storageKeys: {
          local: storageKeys("localStorage"),
          session: storageKeys("sessionStorage"),
        },
      };
    },
  };
}

/** Installs passive listeners (and optional bridge tracing) in the page. */
function pageRecorder(lib, options) {
  if (window.top !== window) return;
  if (window.__r3eProbeState) window.__r3eProbeState.stop();

  const debug = console.debug.bind(console);
  const undo = [];
  const wrapped = new Set();
  let lastScreen = "";
  let screenTimer;

  function emit(kind, data) {
    debug(
      options.marker,
      options.runId,
      JSON.stringify({ kind: kind, data: data }),
    );
  }

  function serialize(value) {
    const seen = new Set();
    try {
      const text = JSON.stringify(value, function (key, item) {
        if (typeof item === "function") return "[function]";
        if (item instanceof Node) return "[" + item.nodeName + "]";
        if (item && typeof item === "object") {
          if (seen.has(item)) return "[già visto]";
          seen.add(item);
        }
        return item;
      });
      return text === undefined ? String(value) : text.slice(0, 20000);
    } catch (e) {
      return "[non serializzabile]";
    }
  }

  function reportScreen() {
    const list = lib.controls();
    const signature =
      location.href +
      list
        .map(function (item) {
          return item.selector + item.text;
        })
        .join("|");
    if (signature === lastScreen) return;
    lastScreen = signature;
    emit("screen", { url: location.href, controls: list });
  }

  function scheduleScreen() {
    clearTimeout(screenTimer);
    screenTimer = setTimeout(reportScreen, 700);
  }

  function onUserEvent(event) {
    // composedPath() sees through open shadow roots, event.target does not.
    const target = event.composedPath ? event.composedPath()[0] : event.target;
    const element =
      target && target.nodeType === 1 ? target : target && target.parentElement;
    if (element) {
      const control =
        element.closest(
          "a,button,input,select,textarea,[role],[onclick],[ng-click]",
        ) || element;
      emit(event.type, lib.describe(control));
    }
    scheduleScreen();
  }

  function wrap(owner, key, label) {
    const original = owner[key];
    if (wrapped.has(label)) return;
    const wrapper = function () {
      emit("bridge", {
        call: label,
        args: Array.from(arguments).map(serialize),
      });
      return original.apply(this, arguments);
    };
    try {
      owner[key] = wrapper;
    } catch (e) {
      /* strict-mode failure is caught by the check below */
    }
    wrapped.add(label);
    if (owner[key] !== wrapper) {
      emit("bridge-skipped", {
        call: label,
        reason: "proprietà in sola lettura",
      });
      return;
    }
    undo.push(function () {
      if (owner[key] === wrapper) owner[key] = original;
    });
  }

  function traceBridge() {
    for (const global of lib.customGlobals()) {
      if (global.native) wrap(window, global.name, global.name);
      for (const member of global.members) {
        if (member.native)
          wrap(
            window[global.name],
            member.name,
            global.name + "." + member.name,
          );
      }
    }
  }

  function onReady() {
    if (options.trace) traceBridge();
    scheduleScreen();
  }

  for (const type of ["click", "change"]) {
    document.addEventListener(type, onUserEvent, {
      capture: true,
      passive: true,
    });
    undo.push(function () {
      document.removeEventListener(type, onUserEvent, { capture: true });
    });
  }
  for (const type of ["DOMContentLoaded", "load", "hashchange", "popstate"]) {
    window.addEventListener(type, onReady);
    undo.push(function () {
      window.removeEventListener(type, onReady);
    });
  }

  window.__r3eProbeState = {
    stop: function () {
      clearTimeout(screenTimer);
      while (undo.length) undo.pop()();
      delete window.__r3eProbeState;
    },
  };
  onReady();
}

const inventoryExpression = `(${pageLib})().inventory()`;
const recorderExpression = `(${pageRecorder})((${pageLib})(), ${JSON.stringify({
  marker: MARKER,
  runId: RUN_ID,
  trace: args.trace,
})})`;

// ---------------------------------------------------------------------------
// Chrome DevTools Protocol client
// ---------------------------------------------------------------------------

class CdpSession {
  #socket;
  #nextId = 1;
  #pending = new Map();
  #listeners = new Map();

  static async open(url) {
    const session = new CdpSession();
    session.#socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("timeout di connessione")),
        5000,
      );
      session.#socket.addEventListener(
        "open",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      session.#socket.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          reject(new Error("connessione rifiutata"));
        },
        { once: true },
      );
    });
    session.#socket.addEventListener("message", (event) =>
      session.#receive(JSON.parse(event.data)),
    );
    session.#socket.addEventListener("close", () => {
      for (const { reject } of session.#pending.values())
        reject(new Error("pagina chiusa"));
      session.#pending.clear();
      session.#dispatch("closed", {});
    });
    return session;
  }

  #receive(message) {
    if (!message.id) return this.#dispatch(message.method, message.params);
    const request = this.#pending.get(message.id);
    if (!request) return;
    this.#pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  }

  #dispatch(method, params) {
    for (const listener of this.#listeners.get(method) ?? []) listener(params);
  }

  on(method, listener) {
    this.#listeners.set(method, [
      ...(this.#listeners.get(method) ?? []),
      listener,
    ]);
  }

  send(method, params = {}) {
    if (this.#socket.readyState !== WebSocket.OPEN)
      return Promise.reject(new Error("pagina chiusa"));
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`${method}: nessuna risposta in 10 s`));
      }, 10_000);
      const settle = (callback) => (value) => {
        clearTimeout(timer);
        callback(value);
      };
      this.#pending.set(id, {
        resolve: settle(resolve),
        reject: settle(reject),
      });
      this.#socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      );
    return result.value;
  }

  close() {
    this.#socket.close();
  }
}

// ---------------------------------------------------------------------------
// Endpoint discovery
// ---------------------------------------------------------------------------

const getJson = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

/** Steam's own web helper can expose a debugger on the same port. */
const isSteam = (targets) =>
  targets.some((target) =>
    /steamloopback\.host|store\.steampowered\.com|SharedJSContext/i.test(
      `${target.url} ${target.title}`,
    ),
  );

/** Tries IPv4 first, then IPv6: another program may hold the port on one of them only. */
async function findEndpoint() {
  const problems = [];
  for (const host of ["127.0.0.1", "[::1]"]) {
    const base = `http://${host}:${args.port}`;
    try {
      const targets = await getJson(`${base}/json/list`);
      if (!Array.isArray(targets)) throw new Error("risposta inattesa");
      if (isSteam(targets)) {
        problems.push(`${base}: risponde il debugger di Steam, non RaceRoom`);
        continue;
      }
      const version = await getJson(`${base}/json/version`).catch(() => ({}));
      return { base, targets, browser: version.Browser ?? "sconosciuto" };
    } catch (error) {
      // fetch() reports socket failures through `cause`; anything else means somebody did answer.
      const reason =
        error.cause?.code === "ECONNREFUSED"
          ? "nessuno in ascolto"
          : error.cause
            ? `non raggiungibile (${error.cause.code ?? error.cause.message})`
            : `risponde un altro programma (${error.message})`;
      problems.push(`${base}: ${reason}`);
    }
  }
  return { problems };
}

const isPage = (target) =>
  !["service_worker", "worker", "shared_worker", "browser"].includes(
    target.type,
  );

// ---------------------------------------------------------------------------
// Snapshot mode
// ---------------------------------------------------------------------------

const bridgeNames = (globals) =>
  globals.flatMap((item) => [
    ...(item.native ? [`${item.name}()`] : []),
    ...item.members
      .filter((member) => member.native)
      .map((member) => `${item.name}.${member.name}()`),
  ]);

function printList(title, items, max = 25) {
  console.log(`\n  ${title}: ${items.length || "nessuno"}`);
  for (const item of items.slice(0, max)) console.log(`    - ${item}`);
  if (items.length > max)
    console.log(`    … altri ${items.length - max} nel report`);
}

async function snapshot() {
  const endpoint = await findEndpoint();
  if (!endpoint.base) {
    fail(`Menu di RaceRoom non trovato.
${endpoint.problems.map((problem) => `  - ${problem}`).join("\n")}

Controlla che:
  1. in Steam, RaceRoom > Proprietà > Opzioni di avvio contenga -webdev
  2. il gioco sia aperto e fermo sul menu principale
  3. nessun altro programma usi la porta ${args.port}`);
  }

  console.log(`Debugger trovato su ${endpoint.base} (${endpoint.browser})`);
  const pages = [];
  for (const target of endpoint.targets.filter(isPage)) {
    console.log(
      `\n■ ${clip(target.title || "(senza titolo)", 80)}\n  ${clip(target.url, 160)}`,
    );
    if (!target.webSocketDebuggerUrl) {
      console.log("  Già in uso da un altro debugger: chiudilo e riprova.");
      pages.push({
        url: target.url,
        title: target.title,
        error: "debugger già collegato",
      });
      continue;
    }
    try {
      const session = await CdpSession.open(target.webSocketDebuggerUrl);
      const page = redactDeep(await session.evaluate(inventoryExpression));
      const scope = await session
        .send("Runtime.globalLexicalScopeNames")
        .catch(() => ({ names: [] }));
      page.lexicalGlobals = scope.names;
      session.close();
      pages.push(page);

      console.log(
        `  Framework: ${page.frameworks.join(", ") || "non riconosciuto"}`,
      );
      printList(
        "Possibile bridge nativo verso il gioco",
        bridgeNames(page.globals),
      );
      printList(
        "Oggetti e funzioni globali del menu",
        page.globals.map(
          (item) =>
            `${item.name} (${item.type}, ${item.members.length} membri)`,
        ),
      );
      printList(
        "Controlli visibili",
        page.controls.map(
          (item) => `${item.text || `<${item.tag}>`}  →  ${item.selector}`,
        ),
      );
    } catch (error) {
      console.log(`  Non leggibile: ${error.message}`);
      pages.push({
        url: target.url,
        title: target.title,
        error: error.message,
      });
    }
  }

  const file = path.join(args.out, `r3e-snapshot-${STAMP}.json`);
  writeFileSync(
    file,
    JSON.stringify(
      redactDeep({
        createdAt: new Date().toISOString(),
        browser: endpoint.browser,
        pages,
      }),
      null,
      2,
    ),
  );
  console.log(`\nReport completo: ${path.resolve(file)}`);
}

// ---------------------------------------------------------------------------
// Record mode
// ---------------------------------------------------------------------------

const NOISE = new Set([
  "Image",
  "Stylesheet",
  "Font",
  "Media",
  "Script",
  "Manifest",
]);

async function record() {
  const file = path.join(args.out, `r3e-record-${STAMP}.ndjson`);
  const sessions = new Map();
  const counts = new Map();
  const endpoints = new Set();
  const bridgeCalls = new Set();
  let stopping = false;

  function log(kind, data, preview) {
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    appendFileSync(
      file,
      `${JSON.stringify({ time: new Date().toISOString(), kind, ...redactDeep(data) })}\n`,
    );
    if (preview)
      console.log(
        `${new Date().toLocaleTimeString("it-IT")}  ${kind.padEnd(9)} ${clip(preview, 150)}`,
      );
  }

  function onPageEvent({ kind, data }) {
    if (kind === "screen")
      return log(
        "screen",
        data,
        `${data.controls.length} controlli, ${data.url}`,
      );
    if (kind === "bridge") {
      bridgeCalls.add(data.call);
      return log(
        "bridge",
        { call: data.call, args: data.args.map((item) => clip(item)) },
        `${data.call}(${data.args.join(", ")})`,
      );
    }
    if (kind === "bridge-skipped")
      return log(kind, data, `${data.call}: ${data.reason}`);
    log(
      kind,
      data,
      `${data.text || `<${data.tag}>`}  →  ${data.selector}${data.value ? `  ${JSON.stringify(data.value)}` : ""}`,
    );
  }

  async function attach(target) {
    const session = await CdpSession.open(target.webSocketDebuggerUrl);
    sessions.set(target.id, { session });
    const tracked = new Map();

    session.on("closed", () => {
      sessions.delete(target.id);
      if (!stopping)
        log(
          "page-gone",
          { url: target.url },
          `${target.url} (gara avviata, o menu ricaricato)`,
        );
    });
    session.on("Page.frameNavigated", ({ frame }) => {
      if (!frame.parentId) log("navigate", { url: frame.url }, frame.url);
    });
    session.on("Page.navigatedWithinDocument", ({ url }) =>
      log("route", { url }, url),
    );
    session.on("Network.requestWillBeSent", ({ requestId, request, type }) => {
      if (NOISE.has(type) || request.url.startsWith("data:")) return;
      const url = request.url.split(/[?#]/)[0];
      tracked.set(requestId, `${request.method} ${url}`);
      endpoints.add(redact(`${request.method} ${url}`));
      log(
        "request",
        {
          method: request.method,
          url: request.url,
          type,
          body: request.postData && clip(request.postData),
        },
        `${request.method} ${request.url}`,
      );
    });
    session.on("Network.responseReceived", ({ requestId, response }) => {
      if (!tracked.has(requestId)) return;
      log("response", {
        request: tracked.get(requestId),
        status: response.status,
        mimeType: response.mimeType,
      });
      tracked.delete(requestId);
    });
    session.on("Network.webSocketCreated", ({ url }) => {
      endpoints.add(redact(`WS ${url.split(/[?#]/)[0]}`));
      log("ws-open", { url }, url);
    });
    session.on("Network.webSocketFrameSent", ({ response }) =>
      log(
        "ws-sent",
        { data: clip(response.payloadData) },
        response.payloadData,
      ),
    );
    session.on("Network.webSocketFrameReceived", ({ response }) =>
      log("ws-recv", { data: clip(response.payloadData) }),
    );
    session.on("Runtime.consoleAPICalled", ({ type, args: values }) => {
      if (values[0]?.value === MARKER) {
        // Runtime.enable replays old messages: skip those left by a previous run.
        if (values[1]?.value === RUN_ID)
          onPageEvent(JSON.parse(values[2].value));
        return;
      }
      log("console", {
        level: type,
        text: clip(
          values
            .map((item) => item.value ?? item.description ?? item.type)
            .join(" "),
          1000,
        ),
      });
    });

    await session.send("Runtime.enable");
    await session.send("Page.enable");
    await session.send("Network.enable");
    const script = await session.send("Page.addScriptToEvaluateOnNewDocument", {
      source: recorderExpression,
    });
    if (sessions.has(target.id))
      sessions.get(target.id).scriptId = script.identifier;
    await session.evaluate(recorderExpression);
    log(
      "page",
      { url: target.url, title: target.title },
      `collegato a ${target.title || target.url}`,
    );
  }

  async function stop() {
    if (stopping) return;
    stopping = true;
    for (const { session, scriptId } of sessions.values()) {
      if (scriptId)
        await session
          .send("Page.removeScriptToEvaluateOnNewDocument", {
            identifier: scriptId,
          })
          .catch(() => {});
      await session
        .evaluate("window.__r3eProbeState && window.__r3eProbeState.stop()")
        .catch(() => {});
      session.close();
    }
    if (!counts.size) {
      console.log(
        "\nNessun evento registrato: il menu non si è mai collegato.",
      );
      process.exit(1);
    }
    console.log(
      `\n\nEventi: ${[...counts].map(([kind, count]) => `${kind} ${count}`).join(", ")}`,
    );
    printList("Endpoint contattati dal menu", [...endpoints]);
    if (args.trace) printList("Funzioni del bridge chiamate", [...bridgeCalls]);
    console.log(`\nRegistrazione completa: ${path.resolve(file)}`);
    process.exit(0);
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  console.log(
    "In attesa del menu di RaceRoom. Imposta e avvia una gara come fai di solito, poi premi Ctrl+C.\n",
  );
  const failed = new Set();
  let lastProblem = "";
  while (!stopping) {
    // The menu page can be destroyed and recreated around a race, so keep looking for it.
    const { targets = [], problems } = await findEndpoint();
    const problem = problems?.join("; ") ?? "";
    if (problem && problem !== lastProblem && !sessions.size)
      console.log(`  ${problem}`);
    lastProblem = problem;
    for (const target of targets.filter(isPage)) {
      if (stopping || sessions.has(target.id)) continue;
      if (!target.webSocketDebuggerUrl) {
        if (!failed.has(target.id))
          console.log(
            `  ${clip(target.url, 100)}: già in uso da un altro debugger, chiudilo`,
          );
        failed.add(target.id);
        continue;
      }
      await attach(target).catch((error) => {
        sessions.get(target.id)?.session.close();
        if (!failed.has(target.id))
          console.log(
            `  Impossibile collegarsi a ${clip(target.url, 100)}: ${error.message}`,
          );
        failed.add(target.id);
      });
    }
    await sleep(1000);
  }
}

mkdirSync(args.out, { recursive: true });
await (args.record ? record() : snapshot());
