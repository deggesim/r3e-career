/**
 * Starts a Renault Clio Cup race in RaceRoom and checks what the career relies on:
 * the grid, the liveries and the player's row in the result file.
 *
 *   npm run race-test
 *
 * If RaceRoom is closed, it is started through Steam. If it is open without -webdev, close it first.
 * Options, after "--": --layout 1672  --laps 2  --ai 96  --livery <id>
 * It changes no file. Stop it with Ctrl+C.
 */
import { execFile, spawn } from "node:child_process";
import { access, readdir, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs, promisify } from "node:util";
import { readCatalog, type GameCatalog, type Seat } from "../src/core/gameData.ts";
import { parseRaceReport } from "../src/core/raceReport.ts";
import { raceAddress } from "../src/core/raceSetup.ts";
import { CLIO_CUP } from "../src/core/series.ts";
import { findGame, findSteamFolders } from "../src/main/gameFiles.ts";

const DEBUGGER = "http://127.0.0.1:8080";
const MENU = "https://game.raceroomracing.com/";
const STEAM_APP = "211500";
const MENU_TIMEOUT_MS = 180_000;
// It took 12 seconds on 26 December 2026
const RACE_TIMEOUT_MS = 60_000;
const run = promisify(execFile);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const { values: options } = parseArgs({
  options: {
    // Monza Junior: short, and room for 58 cars
    layout: { type: "string", default: "1672" },
    laps: { type: "string", default: "2" },
    ai: { type: "string" },
    livery: { type: "string" },
  },
});

interface Page {
  type: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

const listPages = async (): Promise<Page[]> => {
  try {
    return (await (await fetch(`${DEBUGGER}/json/list`, { signal: AbortSignal.timeout(2000) })).json()) as Page[];
  } catch {
    return [];
  }
};

/** Runs an expression in a page of the game and returns its value. */
const evaluate = (page: Page, expression: string): Promise<unknown> =>
  new Promise((resolve, reject) => {
    if (!page.webSocketDebuggerUrl) return reject(new Error("The page is used by another debugger: close it."));
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    const timer = setTimeout(() => socket.close(), 5000);
    socket.onopen = () =>
      socket.send(
        JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, userGesture: true } }),
      );
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as { id?: number; result?: { result?: { value?: unknown } } };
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
  (await listPages()).find(({ type, url }) => type === "page" && url.startsWith(MENU) && !url.includes("/game-menu/"));

/** Steam adds -webdev to this start only: the player's launch options stay as they are. */
const startGame = async (steamFolders: string[]): Promise<void> => {
  for (const steam of steamFolders.map((folder) => path.join(folder, "steam.exe"))) {
    if (!(await access(steam).then(() => true, () => false))) continue;
    return new Promise((resolve, reject) => {
      const child = spawn(steam, ["-applaunch", STEAM_APP, "-webdev"], { detached: true, stdio: "ignore" });
      child.once("error", reject);
      child.once("spawn", () => {
        child.unref();
        resolve();
      });
    });
  }
  throw new Error("Steam was not found. Start RaceRoom with -webdev yourself, then try again.");
};

const openMenu = async (steamFolders: string[]): Promise<Page> => {
  const open = await findMenu();
  if (open) return open;
  await startGame(steamFolders);
  console.log("RaceRoom is starting. Waiting for its menu...");
  const deadline = Date.now() + MENU_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(1000);
    const page = await findMenu();
    // gameClient is what the game adds to its own pages
    const ready = page && (await evaluate(page, `document.readyState === "complete" && typeof gameClient === "function"`).catch(() => false));
    if (page && ready) {
      await sleep(3000);
      return page;
    }
  }
  throw new Error("The menu did not answer. If RaceRoom was already open, close it and try again.");
};

/** Does what the menu does on Start: a temporary link, clicked and removed. */
const startRace = async (menu: Page, address: string): Promise<void> => {
  await evaluate(
    menu,
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(address)};
      document.body.append(link); link.click(); link.remove(); })()`,
  );
};

const resultsFolder = async (): Promise<string> => {
  const documents =
    process.platform === "win32"
      ? (
          await run("powershell", [
            "-NoProfile",
            "-Command",
            "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')",
          ])
        ).stdout.trim()
      : path.join(os.homedir(), "Documents");
  return path.join(documents, "My Games", "SimBin", "RaceRoom Racing Experience", "UserData", "Log", "Results");
};

/** "Ada Berg" is "A. Berg" on the game's screens. */
const shortName = ({ driverName }: Seat): string => {
  const [first = "", ...rest] = driverName.split(" ");
  return rest.length > 0 ? `${first[0]}. ${rest.join(" ")}` : first;
};

const listOr = (values: string[], none: string): string => (values.length > 0 ? values.join(", ") : none);

const checkGrid = (rows: string[], catalog: GameCatalog, mine: Seat): void => {
  const count = (seat: Seat) => rows.filter((row) => row.includes(` ${shortName(seat)} `)).length;
  const others = catalog.seats.filter((seat) => seat !== mine);
  console.log(`\nGrid: ${rows.length} cars`);
  console.log(`  rivals missing:         ${listOr(others.filter((seat) => count(seat) === 0).map(shortName), "none")}`);
  console.log(`  rivals more than once:  ${listOr(others.filter((seat) => count(seat) > 1).map(shortName), "none")}`);
  console.log(`  ${shortName(mine)}, whose seat you have, is ${count(mine) === 0 ? "not on the grid" : "STILL on the grid"}`);
};

const checkResult = (file: string, text: string, catalog: GameCatalog, mine: Seat): void => {
  console.log(`\nResult file: ${file}`);
  const report = parseRaceReport(text);
  if (!report) return console.log("  NOT READABLE as a race result. Please send me this file.");

  const { entries } = report;
  if (report.abandoned) console.log("  This race was left before the end.");
  const liveries = entries.map((entry) => entry.liveryId);
  const repeated = new Set(liveries.filter((livery, index) => liveries.indexOf(livery) !== index));
  const renamed = entries.filter((entry) => {
    const seat = catalog.seats.find(({ liveryId }) => liveryId === entry.liveryId);
    return seat !== mine && seat?.driverName !== entry.driverName;
  });
  const player = entries.findIndex((entry) => entry.liveryId === mine.liveryId);

  console.log(`  layout ${report.layoutId}, ${entries.length} cars, ${entries.filter((entry) => entry.laps > 0).length} with laps`);
  console.log(`  liveries more than once:         ${listOr([...repeated].map(String), "none")}`);
  console.log(`  names different from the data:   ${listOr(renamed.map((entry) => entry.driverName), "none")}`);
  console.log(`  your row, found by livery:       ${player < 0 ? "MISSING" : `position ${player + 1}, ${entries[player]?.laps} laps`}`);
  console.log(`  rows with a user id:             ${entries.filter((entry) => entry.userId !== undefined).length} (expected 1)`);
  console.log(`  your row has the user id:        ${player >= 0 && entries[player]?.userId !== undefined ? "yes" : "NO"}`);
};

const main = async (): Promise<void> => {
  const steamFolders = await findSteamFolders();
  const { game } = await findGame(steamFolders, process.env.RACEROOM_FOLDER);
  if (!game) throw new Error("RaceRoom was not found. Set RACEROOM_FOLDER to its folder.");
  const catalog = readCatalog(game.dataText, CLIO_CUP);
  const mine = catalog?.seats.find((seat) => !options.livery || seat.liveryId === Number(options.livery));
  if (!catalog || !mine) throw new Error("This RaceRoom has no Clio Cup, or not that livery.");

  const address = raceAddress({
    ...CLIO_CUP,
    layoutId: Number(options.layout),
    liveryId: mine.liveryId,
    aiLevel: options.ai ? Number(options.ai) : "adaptive",
    opponents: catalog.seats.length - 1,
    race: { laps: Number(options.laps) },
    practiceMinutes: 0,
    qualifyingMinutes: 0,
    gridPosition: catalog.seats.length,
  });
  const folder = await resultsFolder();
  console.log(`Your seat: ${mine.number} ${mine.teamName}, instead of ${mine.driverName}`);
  const menu = await openMenu(steamFolders);
  const startedAt = Date.now();
  await startRace(menu, address);
  console.log("Race sent to the game. Drive it to the end, or leave it halfway to see if a result is written.");

  let gridChecked = false;
  let warned = false;
  const sizes = new Map<string, number>();
  for (;;) {
    await sleep(1000);
    if (!gridChecked) {
      const garage = (await listPages()).find(({ url }) => url.startsWith(`${MENU}game-menu/garage`));
      const texts = garage && (await evaluate(garage, `[...document.querySelectorAll("a")].map((a) => a.innerText)`).catch(() => []));
      const rows = ((texts ?? []) as string[]).map((text) => text.replace(/\s+/g, " ").trim()).filter((text) => /^#\d+ /.test(text));
      if (rows.length > 0) {
        checkGrid(rows, catalog, mine);
        gridChecked = true;
      } else if (!warned && Date.now() - startedAt > RACE_TIMEOUT_MS) {
        console.log("\nThe grid has not appeared after a minute. If the race is not loading, the game ignored it.");
        warned = true;
      }
    }
    for (const name of await readdir(folder).catch(() => [])) {
      const file = path.join(folder, name);
      if (!/\.(txt|json)$/i.test(name) || sizes.get(name) === -1) continue;
      const { mtimeMs, size } = await stat(file);
      if (mtimeMs < startedAt) sizes.set(name, -1);
      else if (size === 0 || sizes.get(name) !== size) sizes.set(name, size);
      else {
        // Same size twice: the game has finished writing
        sizes.set(name, -1);
        checkResult(file, await readFile(file, "utf8"), catalog, mine);
        console.log("\nStill watching. Press Ctrl+C to stop.");
      }
    }
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
