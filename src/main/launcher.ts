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
/** The race loaded in 9 seconds on 28 December 2026. */
const GARAGE_TIMEOUT_MS = 60_000;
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

/** Windows PowerShell does it, so the app needs no native library. */
const moveWindow = async (to: "minimized" | "front"): Promise<void> => {
  const move =
    to === "minimized"
      ? "[void][R3E.Window]::ShowWindowAsync($window, 6)"
      : `if ([R3E.Window]::IsIconic($window)) { [void][R3E.Window]::ShowWindowAsync($window, 9); Start-Sleep -Milliseconds 300 }
if (-not [R3E.Window]::SetForegroundWindow($window)) { throw 'Windows kept the game behind.' }`;
  await run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `$ErrorActionPreference = 'Stop'
Add-Type -Namespace R3E -Name Window -MemberDefinition '
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr window);
[DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr window, int command);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);'
$window = (Get-Process ${path.parse(GAME_PROCESS).name}).MainWindowHandle
${move}`,
    ],
    { windowsHide: true, timeout: 15_000 },
  );
};

/** What touches Windows: tests replace it. */
export type GameSystem = {
  isGameRunning: () => Promise<boolean>;
  startGame: (steamFolders: string[]) => Promise<void>;
  moveWindow: (to: "minimized" | "front") => Promise<void>;
};

const warn = (what: string, error: unknown): void =>
  console.warn(what, error instanceof Error ? error.message : error);

/** Does what the menu does on Start: a temporary link, clicked and removed. */
export const startRace = async (menu: Page, address: string): Promise<void> => {
  await evaluate(
    menu,
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(address)};
      document.body.append(link); link.click(); link.remove(); })()`,
  );
};

const waitForGarage = async (isWanted: () => boolean): Promise<void> => {
  const deadline = Date.now() + GARAGE_TIMEOUT_MS;
  while (isWanted() && Date.now() < deadline) {
    await sleep(1000);
    const pages = await listPages();
    if (pages.some(({ url }) => url.startsWith(`${MENU}game-menu/garage`)))
      return;
  }
};

export const createLauncher = (
  findSteamFolders: () => Promise<string[]>,
  system: GameSystem = { isGameRunning, startGame, moveWindow },
) => {
  // Shared by all who need the menu: Steam must not be asked twice while the game starts
  let opening: Promise<Page> | undefined;

  const share = (open: () => Promise<Page>): Promise<Page> => {
    opening ??= open().finally(() => {
      opening = undefined;
    });
    return opening;
  };

  /** A window that cannot be moved never stops a race. */
  const move = (to: "minimized" | "front"): Promise<void> =>
    system
      .moveWindow(to)
      .catch((error: unknown) => warn("Game window not moved:", error));

  /**
   * The game's menu, ready for a race. Starts the game through Steam when it is closed. When it is
   * open without -webdev its menu never answers: then it gives up after a short wait.
   */
  const findOrStart = async (): Promise<Page> => {
    const open = await findMenu();
    if (open) return open;
    const running = await system.isGameRunning();
    if (!running) await system.startGame(await findSteamFolders());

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

  const openMenu = (): Promise<Page> => share(findOrStart);

  /** Starts a closed game and leaves it minimized. One already open is the player's: it is not touched. */
  const prepareGame = async (): Promise<void> => {
    try {
      if (await system.isGameRunning()) return;
      await share(async () => {
        const menu = await findOrStart();
        // Before the menu is handed over: a race waiting for it must not be hidden later
        await move("minimized");
        return menu;
      });
    } catch (error) {
      warn("RaceRoom was not prepared:", error);
    }
  };

  /**
   * `guided` when the menu cannot be reached: the player then sets the race up by hand.
   * The menu can take minutes to open: `isWanted` tells whether the race was cancelled meanwhile.
   */
  const launchRace = async (
    address: string,
    isWanted: () => boolean,
  ): Promise<"automatic" | "guided"> => {
    try {
      const menu = await openMenu();
      if (isWanted()) {
        await startRace(menu, address);
        await waitForGarage(isWanted);
        // Also without a garage: a problem must be seen
        if (isWanted()) await move("front");
      }
      return "automatic";
    } catch (error) {
      warn("Race launch failed:", error);
      return "guided";
    }
  };

  return { openMenu, prepareGame, launchRace };
};
