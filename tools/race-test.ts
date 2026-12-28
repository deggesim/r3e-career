/**
 * Starts a race in RaceRoom, by default of the Renault Clio Cup, and checks what the career relies on:
 * the grid, the liveries and the player's row in the result file.
 *
 *   npm run race-test
 *
 * If RaceRoom is closed, it is started through Steam. If it is open without -webdev, close it first.
 * Options, after "--": --layout 1672  --laps 2  --ai 96  --livery <id>
 * --class 14240  --rivals <n> (chosen liveries)  --practice <min>  --qualifying <min>
 * Every value is a whole number. A --class other than the default needs --rivals.
 * It changes no file. Stop it with Ctrl+C.
 */
import { execFile } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs, promisify } from "node:util";
import { readCareerCatalog, type CarSeat } from "../src/core/catalog.ts";
import { parseRaceReport, type RaceReport } from "../src/core/raceReport.ts";
import { raceAddress } from "../src/core/raceSetup.ts";
import { findGame, findSteamFolders } from "../src/main/gameFiles.ts";
import {
  createLauncher,
  evaluate,
  listPages,
  MENU,
  startRace,
} from "../src/main/launcher.ts";

const CLIO_CLASS = "14240";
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
    class: { type: "string", default: CLIO_CLASS },
    rivals: { type: "string" },
    practice: { type: "string", default: "0" },
    qualifying: { type: "string", default: "0" },
  },
});

/** A mistyped option must stop the script before it starts the game. */
const checkOptions = (): void => {
  for (const [name, value] of Object.entries(options))
    if (!/^\d+$/.test(value))
      throw new Error(`--${name} needs a whole number, not "${value}".`);
  // Without chosen rivals the game would be asked for the whole class
  if (options.class !== CLIO_CLASS && options.rivals === undefined)
    throw new Error("--class needs --rivals.");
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
  return path.join(
    documents,
    "My Games",
    "SimBin",
    "RaceRoom Racing Experience",
    "UserData",
    "Log",
    "Results",
  );
};

/** "Ada Berg" is "A. Berg" on the game's screens. */
const shortName = ({ driverName }: CarSeat): string => {
  const [first = "", ...rest] = driverName.split(" ");
  return rest.length > 0 ? `${first[0]}. ${rest.join(" ")}` : first;
};

const listOr = (values: string[], none: string): string =>
  values.length > 0 ? values.join(", ") : none;

/** `count` seats with different drivers, one a team as long as the class has teams left. */
const chooseRivals = (
  seats: CarSeat[],
  mine: CarSeat,
  count: number,
): CarSeat[] => {
  const chosen: CarSeat[] = [];
  const drivers = new Set([mine.driverName]);
  const teams = new Set([mine.teamName]);
  for (const oneATeam of [true, false])
    for (const seat of seats) {
      if (chosen.length === count) return chosen;
      if (drivers.has(seat.driverName)) continue;
      if (oneATeam && teams.has(seat.teamName)) continue;
      chosen.push(seat);
      drivers.add(seat.driverName);
      teams.add(seat.teamName);
    }
  if (chosen.length === count) return chosen;
  throw new Error(`This class has only ${chosen.length} possible rivals.`);
};

/** `rivals` are the seats chosen for the race, absent when the game draws them. */
const checkGrid = (
  rows: string[],
  seats: CarSeat[],
  mine: CarSeat,
  rivals?: CarSeat[],
): void => {
  const count = (seat: CarSeat) =>
    rows.filter((row) => row.includes(` ${shortName(seat)} `)).length;
  const others = rivals ?? seats.filter((seat) => seat !== mine);
  console.log(`\nGrid: ${rows.length} cars`);
  console.log(
    `  rivals missing:         ${listOr(others.filter((seat) => count(seat) === 0).map(shortName), "none")}`,
  );
  console.log(
    `  rivals more than once:  ${listOr(others.filter((seat) => count(seat) > 1).map(shortName), "none")}`,
  );
  if (rivals) {
    // A row shows a name, not a livery: namesakes of a chosen rival cannot be told apart
    const names = new Set(rivals.map(shortName));
    const strangers = seats.filter(
      (seat) => seat !== mine && !names.has(shortName(seat)) && count(seat) > 0,
    );
    console.log(
      `  rivals not chosen:      ${listOr(
        strangers.map((seat) => String(seat.liveryId)),
        "none",
      )}`,
    );
  }
  console.log(
    `  ${shortName(mine)}, whose seat you have, is ${count(mine) === 0 ? "not on the grid" : "STILL on the grid"}`,
  );
};

const checkResult = (
  file: string,
  report: RaceReport | null,
  seats: CarSeat[],
  mine: CarSeat,
  rivals?: CarSeat[],
): void => {
  console.log(`\nResult file: ${file}`);
  if (!report)
    return console.log(
      "  NOT READABLE as a race result. Please send me this file.",
    );

  const { entries } = report;
  const liveries = entries.map((entry) => entry.liveryId);
  const repeated = new Set(
    liveries.filter((livery, index) => liveries.indexOf(livery) !== index),
  );
  const renamed = entries.filter((entry) => {
    const seat = seats.find(({ liveryId }) => liveryId === entry.liveryId);
    return seat !== mine && seat?.driverName !== entry.driverName;
  });
  const player = entries.findIndex((entry) => entry.liveryId === mine.liveryId);
  if (entries[player]?.raceTimeMs === undefined)
    console.log("  This race was left before the end.");

  console.log(
    `  layout ${report.layoutId}, ${entries.length} cars, ${entries.filter((entry) => entry.laps > 0).length} with laps`,
  );
  console.log(
    `  liveries more than once:         ${listOr([...repeated].map(String), "none")}`,
  );
  if (rivals) {
    const chosen = new Set([mine, ...rivals].map((seat) => seat.liveryId));
    console.log(
      `  rivals not chosen:               ${listOr(liveries.filter((livery) => !chosen.has(livery)).map(String), "none")}`,
    );
    const missing = rivals.filter((seat) => !liveries.includes(seat.liveryId));
    console.log(
      `  chosen rivals missing:           ${listOr(
        missing.map((seat) => String(seat.liveryId)),
        "none",
      )}`,
    );
  }
  console.log(
    `  names different from the data:   ${listOr(
      renamed.map((entry) => entry.driverName),
      "none",
    )}`,
  );
  console.log(
    `  your row, found by livery:       ${player < 0 ? "MISSING" : `position ${player + 1}, ${entries[player]?.laps} laps`}`,
  );
  console.log(
    `  rows with a user id:             ${entries.filter((entry) => entry.userId !== undefined).length} (expected 1)`,
  );
  console.log(
    `  your row has the user id:        ${player >= 0 && entries[player]?.userId !== undefined ? "yes" : "NO"}`,
  );
};

const main = async (): Promise<void> => {
  checkOptions();
  const steamFolders = await findSteamFolders();
  const { game } = await findGame(steamFolders, process.env.RACEROOM_FOLDER);
  if (!game)
    throw new Error(
      "RaceRoom was not found. Set RACEROOM_FOLDER to its folder.",
    );
  // Any class with enough cars, also one that the career does not use
  const classId = Number(options.class);
  const catalog = readCareerCatalog(game.dataText, [
    { id: "race-test", classId, level: 1, name: "" },
  ]);
  const seats = catalog?.series[0]?.seats ?? [];
  const mine = seats.find(
    (seat) => !options.livery || seat.liveryId === Number(options.livery),
  );
  if (!mine)
    throw new Error(
      "This RaceRoom has no such class with at least 16 cars, or not that livery.",
    );
  const rivals =
    options.rivals === undefined
      ? undefined
      : chooseRivals(seats, mine, Number(options.rivals));
  const opponents = rivals?.length ?? seats.length - 1;

  const address = raceAddress({
    classId,
    carId: mine.carId,
    layoutId: Number(options.layout),
    liveryId: mine.liveryId,
    aiLevel: options.ai ? Number(options.ai) : "adaptive",
    opponents: rivals?.map((seat) => seat.liveryId) ?? opponents,
    race: { laps: Number(options.laps) },
    practiceMinutes: Number(options.practice),
    qualifyingMinutes: Number(options.qualifying),
    gridPosition: opponents + 1,
  });
  const folder = await resultsFolder();
  console.log(
    `Your seat: ${mine.number} ${mine.teamName}, instead of ${mine.driverName}`,
  );
  console.log(
    "Opening RaceRoom's menu. If the game is closed, Steam starts it: this can take a few minutes.",
  );
  const menu = await createLauncher(async () => steamFolders).openMenu();
  const startedAt = Date.now();
  await startRace(menu, address);
  console.log(
    "Race sent to the game. Drive it to the end, or leave it halfway to see if a result is written.",
  );

  let gridChecked = false;
  let warned = false;
  // Size and time of each file at the last check, and when it was last read
  const seen = new Map<string, string>();
  const read = new Map<string, string>();
  for (;;) {
    await sleep(1000);
    if (!gridChecked) {
      const garage = (await listPages()).find(({ url }) =>
        url.startsWith(`${MENU}game-menu/garage`),
      );
      const texts =
        garage &&
        (await evaluate(
          garage,
          `[...document.querySelectorAll("a")].map((a) => a.innerText)`,
        ).catch(() => []));
      const rows = ((texts ?? []) as string[])
        .map((text) => text.replace(/\s+/g, " ").trim())
        .filter((text) => /^#\d+ /.test(text));
      if (rows.length > 0) {
        checkGrid(rows, seats, mine, rivals);
        gridChecked = true;
      } else if (!warned && Date.now() - startedAt > RACE_TIMEOUT_MS) {
        console.log(
          "\nThe grid has not appeared after a minute. If the race is not loading, the game ignored it.",
        );
        warned = true;
      }
    }
    for (const name of await readdir(folder).catch(() => [])) {
      const file = path.join(folder, name);
      if (!/\.(txt|json)$/i.test(name)) continue;
      const { mtimeMs, size } = await stat(file);
      if (mtimeMs < startedAt || size === 0) continue;
      const version = `${size}:${mtimeMs}`;
      const isStable = seen.get(name) === version;
      seen.set(name, version);
      // The game writes a file at the start of the race and again at the end: a new version is read again
      if (!isStable || read.get(name) === version) continue;
      const text = await readFile(file, "utf8");
      read.set(name, version);
      const report = parseRaceReport(text);
      // Written at the start, before there is a result
      if (report?.entries.length === 0) continue;
      checkResult(file, report, seats, mine, rivals);
      console.log("\nStill watching. Press Ctrl+C to stop.");
    }
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
