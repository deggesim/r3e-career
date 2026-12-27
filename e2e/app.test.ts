import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, type ElectronApplication } from "playwright-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CareerEvent } from "../src/core/career";
import { applyEvent, createCareer } from "../src/core/engine";
import { gameDataText, raceResult, resultFileText } from "../src/core/fixtures";
import { readCatalog } from "../src/core/gameData";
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
  // The pictures come from RaceRoom's site: the test never goes there, and only car 1 has one.
  // Playwright's own route() does not see the requests of an Electron window.
  await app.evaluate(({ protocol }) => {
    protocol.handle("https", ({ url }) =>
      url === "https://game.raceroom.com/store/image_redirect?id=1&size=thumb"
        ? new Response(
            '<svg xmlns="http://www.w3.org/2000/svg" width="66" height="33"/>',
            { headers: { "content-type": "image/svg+xml" } },
          )
        : new Response(null, { status: 404 }),
    );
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
  ).toBe(
    "default-src 'self'; img-src 'self' https://game.raceroom.com https://game.raceroomracing.com",
  );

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
        ...raceResult([drivenLivery, 3 - drivenLivery], drivenLivery, {
          // Nobody set a time in the first qualifying
          [drivenLivery]: { qualifyingMs: round > 1 ? 89_500 : undefined },
        }),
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

  /** A race opened from the calendar: the rows of its three tables. */
  const openRace = async (round: number) => {
    await window
      .getByRole("table")
      .first()
      .getByRole("link")
      .nth(round - 1)
      .click();
    await window.getByText(`Season 1 / Round ${round}`).waitFor();
    return Promise.all(
      ["Finishing order", "Best laps", "Qualifying"].map((name) =>
        window
          .getByRole("region", { name })
          .getByRole("row")
          .allInnerTexts()
          .then((rows) => rows.slice(1).join(" ")),
      ),
    );
  };
  const [finish, laps, qualifying] = await openRace(2);
  expect(finish).toMatch(/Ada\s+15:00\.000[^]+\+1\.000/);
  expect(laps).toMatch(/1:30\.000[^]+\+0\.000/);
  expect(qualifying).toMatch(/Ada\s+1:29\.500$/);

  // A picture that is missing leaves its space, not a broken image
  await vi.waitFor(async () => {
    const pictures = await window
      .locator("table img")
      .evaluateAll((images) =>
        (images as HTMLImageElement[]).map((image) => [
          new URL(image.src).searchParams.get("id"),
          image.naturalWidth > 0,
          getComputedStyle(image).visibility,
        ]),
      );
    expect(pictures).toContainEqual(["1", true, "visible"]);
    expect(pictures).toContainEqual(["2", false, "hidden"]);
  });

  await window.getByRole("link", { name: "Season 1", exact: true }).click();
  await heading("How it went");
  // Nobody set a time in the first qualifying
  expect((await openRace(1))[2]).toBe("");
  await window.getByText("No times in this race.").waitFor();

  await window.getByRole("link", { name: "Driver" }).click();
  await heading("Ada");
  await window.getByRole("cell", { name: "North Team" }).waitFor();
  await window.getByText("€37,000").waitFor();
  await window.getByRole("cell", { name: "+€32,000" }).waitFor();
  await press("Start season 2");
  await heading("Offers for season 2");

  await window.getByRole("link", { name: "Driver" }).click();
  await window.getByRole("link", { name: "Season 1" }).click();
  await heading("Season 1");
  expect((await openRace(8))[0]).toContain("15:00.000");
}, 120_000);

it("explains the price of a bought seat until the end of its season", async () => {
  await useTestGame();
  const catalog = readCatalog(gameDataText(CLIO_CUP.classId, 4), CLIO_CUP)!;
  const career = createCareer(
    {
      createdAt: "2026-12-27T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada",
      seriesId: CLIO_CUP.id,
      ownedTrackIds: catalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    catalog,
  );
  // The test game has one team: its seat gets a price here
  const [offer] = career.season.offers;
  career.season.offers = [{ ...offer!, price: 4000 }];
  const { liveryId } = offer!;
  const events: CareerEvent[] = [
    { type: "contract-accepted", liveryId },
    { type: "ai-level-set", level: 95 },
    ...career.season.rounds.flatMap((_, round): CareerEvent[] => [
      { type: "race-launched", round, atMs: 1 },
      {
        type: "result-accepted",
        round,
        report: raceResult([liveryId, 3 - liveryId], liveryId),
      },
    ]),
  ];
  await writeFile(
    path.join(root, "user", "career.json"),
    JSON.stringify(
      events.reduce((now, event) => applyEvent(now, event, catalog), career),
    ),
  );

  const window = await launch();
  await window.getByRole("link", { name: "Contracts" }).click();
  await window.getByText("Price of the seat").waitFor();
  await window.getByText("€4,000").waitFor();
  await window.getByRole("link", { name: "Season" }).click();
  // 8 prizes of 2,500, no salary
  await window.getByText("+€16,000").waitFor();
  await window.getByText("Price of the seat").waitFor();
  await window.getByText("-€4,000").waitFor();
}, 60_000);
