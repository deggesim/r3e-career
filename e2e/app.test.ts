import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, type ElectronApplication } from "playwright-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { gameDataText, raceResult, resultFileText } from "../src/core/fixtures";
import { CLIO_CUP } from "../src/core/series";
import type { AppState } from "../src/shared/contracts";

const electronPath = createRequire(import.meta.url)(
  "electron",
) as unknown as string;

let root: string;
let app: ElectronApplication | undefined;

/** Starts the built app with its own settings folder, away from the real one. */
const launch = async () => {
  app = await _electron.launch({
    env: {
      ...(process.env as Record<string, string>),
      // Keeps the test away from the player's results, and the game closed
      R3E_CAREER_RESULTS: path.join(root, "UserData", "Log", "Results"),
    },
    executablePath: electronPath,
    // GitHub's Linux machines do not allow Chromium's sandbox
    args: [
      ".",
      `--user-data-dir=${path.join(root, "user")}`,
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    ],
  });
  const window = await app.firstWindow();
  window.setDefaultTimeout(15_000);
  return window;
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-app-"));
  const data = path.join(root, "game", "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(
    path.join(data, "r3e-data.json"),
    gameDataText(CLIO_CUP.classId, 4),
  );
});

afterEach(async () => {
  await app?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

const useTestGame = async () => {
  await mkdir(path.join(root, "user"));
  await writeFile(
    path.join(root, "user", "settings.json"),
    // The tests read English, whatever the language of the computer
    JSON.stringify({ gameFolder: path.join(root, "game"), language: "en" }),
  );
};

it("opens on a new career when the game is known", async () => {
  await useTestGame();
  const window = await launch();
  await window.getByRole("heading", { name: "Start a career" }).waitFor();
  const start = window.getByRole("button", { name: "Start the career" });
  expect(await start.isDisabled()).toBe(true);
  await window.getByText("You need 4 more track layouts").waitFor();
  // The dev policy is looser: it must never reach the built app
  expect(
    await window
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content"),
  ).toBe("default-src 'self'");

  // The window has no frame: its own bar holds the buttons and the language
  const isMaximized = () =>
    app!.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.isMaximized(),
    );
  await window.getByRole("button", { name: "Maximize or restore" }).click();
  await vi.waitFor(async () => expect(await isMaximized()).toBe(true));
  await window.getByRole("button", { name: "Maximize or restore" }).click();
  await vi.waitFor(async () => expect(await isMaximized()).toBe(false));
  await window.getByRole("button", { name: "Close" }).waitFor();
  await window.getByRole("button", { name: "Language: English" }).click();
  await window.getByRole("button", { name: "Italiano" }).click();
  await window.getByRole("heading", { name: "Inizia una carriera" }).waitFor();
}, 60_000);

it("plays a whole season through the screens", async () => {
  await useTestGame();
  const window = await launch();
  const press = (name: string | RegExp) =>
    window.getByRole("button", { name }).click();
  const heading = (name: string | RegExp) =>
    window.getByRole("heading", { name }).waitFor();
  /** What the player cannot see: the ids that go in the result file. */
  const getSeason = async () => {
    const state = await window.evaluate(() =>
      (
        globalThis as unknown as { app: { getState: () => Promise<AppState> } }
      ).app.getState(),
    );
    if (state.status !== "ready") throw new Error(`state is ${state.status}`);
    return state.career.season;
  };
  const results = path.join(root, "UserData", "Log", "Results");
  await mkdir(results, { recursive: true });
  /** Test data has two cars, 1 and 2. */
  const finishRace = async (round: number, drivenLivery: number) => {
    const { rounds } = await getSeason();
    await writeFile(
      path.join(results, `${round}_Race1.txt`),
      resultFileText({
        ...raceResult([drivenLivery, 3 - drivenLivery], drivenLivery),
        layoutId: rounds[round - 1]!.layoutId,
      }),
    );
  };

  await window.getByLabel("Driver name").fill("Ada");
  await press("Select all");
  await press("Start the career");

  await heading("Season 1: choose a team");
  await press("See the offers");
  await window.getByText("Salary per race").waitFor();
  await window.getByText("€1,500").waitFor();
  await press("Sign with North Team");
  await window.getByLabel("AI level").fill("95");
  await press("Confirm the level");

  const { contract } = await getSeason();
  const own = contract!.liveryId;

  await window.getByText("Round 1 of 8").waitFor();
  await press("Race");
  await window.getByText("Waiting for the result").waitFor();
  // The test never starts the game: the player gets the checklist
  await window.getByText("If the race did not start by itself").waitFor();
  await press("Cancel");
  await press("Race");
  // A file older than the start of the race would be ignored
  await window.getByText("Waiting for the result").waitFor();

  // The other car: the player decides
  await finishRace(1, 3 - own);
  await heading("Is this the race you drove for the team?");
  await press("Count it");
  await heading("Round 1: your result");
  await window.getByText("P1: that is what we signed you for.").waitFor();
  // The test never reads a real game. 5,000, the salary and the prize of a win
  await window.getByText("The damage was not read").waitFor();
  await window.getByText("€9,000").first().waitFor();
  await press("Mark as read");

  for (let round = 2; round <= 8; round++) {
    await window.getByText(`Round ${round} of 8`).waitFor();
    await press("Race");
    await window.getByText("Waiting for the result").waitFor();
    await finishRace(round, own);
    await heading(`Round ${round}: your result`);
  }

  await heading("Season 1 is over");
  await press("See the season");
  await heading("How it went");
  // Two headers, 8 rounds and 2 cars
  expect(await window.getByRole("row").count()).toBe(12);

  await window.getByRole("link", { name: "Driver" }).click();
  await heading("Ada");
  await window.getByRole("cell", { name: "North Team" }).waitFor();
  await window.getByText("€37,000").waitFor();
  await window.getByRole("cell", { name: "+€32,000" }).waitFor();
  await press("Start season 2");
  await heading("Offers for season 2");
}, 120_000);
