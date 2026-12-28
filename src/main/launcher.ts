/**
 * Starts a race through RaceRoom's menu, a web page that the game exposes on 127.0.0.1:8080 when it
 * runs with -webdev. `tools/race-test.ts` uses it too: Node runs that tool directly, so this file
 * imports nothing from Electron and uses no TypeScript-only syntax.
 */
import { execFile, spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const DEBUGGER = "http://127.0.0.1:8080";
export const MENU = "https://game.raceroomracing.com/";
const STEAM_APP = "211500";
const GAME_PROCESS = "RRRE64.exe";
const MENU_TIMEOUT_MS = 180_000;
// Enough for a game started by hand with -webdev to show its menu
const OPEN_GAME_TIMEOUT_MS = 20_000;
const run = promisify(execFile);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type Page = {
  type: string;
  url: string;
  webSocketDebuggerUrl?: string;
};

export const listPages = async (): Promise<Page[]> => {
  try {
    return (await (
      await fetch(`${DEBUGGER}/json/list`, {
        signal: AbortSignal.timeout(2000),
      })
    ).json()) as Page[];
  } catch {
    return [];
  }
};

/** Runs an expression in a page of the game and returns its value. */
export const evaluate = (page: Page, expression: string): Promise<unknown> =>
  new Promise((resolve, reject) => {
    if (!page.webSocketDebuggerUrl)
      return reject(
        new Error("The page is used by another debugger: close it."),
      );
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    const timer = setTimeout(() => socket.close(), 5000);
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          id: 1,
          method: "Runtime.evaluate",
          params: { expression, returnByValue: true, userGesture: true },
        }),
      );
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as {
        id?: number;
        result?: { result?: { value?: unknown } };
      };
      if (message.id !== 1) return;
      resolve(message.result?.result?.value);
      socket.close();
    };
    socket.onclose = () => {
      clearTimeout(timer);
      reject(new Error("The game's page did not answer."));
    };
  });

const findMenu = async (): Promise<Page | undefined> =>
  (await listPages()).find(
    ({ type, url }) =>
      type === "page" && url.startsWith(MENU) && !url.includes("/game-menu/"),
  );

const isGameRunning = async (): Promise<boolean> => {
  if (process.platform !== "win32") return false;
  const { stdout } = await run("tasklist", [
    "/FI",
    `IMAGENAME eq ${GAME_PROCESS}`,
    "/NH",
  ]).catch(() => ({ stdout: "" }));
  return stdout.toLowerCase().includes(GAME_PROCESS.toLowerCase());
};

/** Steam adds -webdev to this start only: the player's launch options stay as they are. */
const startGame = async (steamFolders: string[]): Promise<void> => {
  for (const steam of steamFolders.map((folder) =>
    path.join(folder, "steam.exe"),
  )) {
    if (
      !(await access(steam).then(
        () => true,
        () => false,
      ))
    )
      continue;
    return new Promise((resolve, reject) => {
      const child = spawn(steam, ["-applaunch", STEAM_APP, "-webdev"], {
        detached: true,
        stdio: "ignore",
      });
      child.once("error", reject);
      child.once("spawn", () => {
        child.unref();
        resolve();
      });
    });
  }
  throw new Error(
    "Steam was not found. Start RaceRoom with -webdev yourself, then try again.",
  );
};

/**
 * The game's menu, ready for a race. Starts the game through Steam when it is closed. When it is
 * open without -webdev its menu never answers: then it gives up after a short wait.
 */
export const openMenu = async (steamFolders: string[]): Promise<Page> => {
  const open = await findMenu();
  if (open) return open;
  const running = await isGameRunning();
  if (!running) await startGame(steamFolders);

  const deadline =
    Date.now() + (running ? OPEN_GAME_TIMEOUT_MS : MENU_TIMEOUT_MS);
  while (Date.now() < deadline) {
    await sleep(1000);
    const page = await findMenu();
    // gameClient is what the game adds to its own pages
    const ready =
      page &&
      (await evaluate(
        page,
        `document.readyState === "complete" && typeof gameClient === "function"`,
      ).catch(() => false));
    if (page && ready) {
      // shortcut: a fixed pause after the menu answers, tried once. Wait for a menu element if races get lost
      await sleep(3000);
      return page;
    }
  }
  throw new Error(
    running
      ? "RaceRoom is open without -webdev: close it and try again."
      : "The menu did not answer.",
  );
};

/** Does what the menu does on Start: a temporary link, clicked and removed. */
export const startRace = async (menu: Page, address: string): Promise<void> => {
  await evaluate(
    menu,
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(address)};
      document.body.append(link); link.click(); link.remove(); })()`,
  );
};

/**
 * `guided` when the menu cannot be reached: the player then sets the race up by hand.
 * The menu can take minutes to open: `isWanted` tells whether the race was cancelled meanwhile.
 */
export const launchRace = async (
  address: string,
  steamFolders: string[],
  isWanted: () => boolean,
): Promise<"automatic" | "guided"> => {
  try {
    const menu = await openMenu(steamFolders);
    if (isWanted()) await startRace(menu, address);
    return "automatic";
  } catch (error) {
    console.warn(
      "Race launch failed:",
      error instanceof Error ? error.message : error,
    );
    return "guided";
  }
};
