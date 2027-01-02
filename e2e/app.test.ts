import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  _electron,
  type ElectronApplication,
  type Locator,
  type Page,
} from "playwright-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { version } from "../package.json";
import { applyCareerEvent, startCareer } from "../src/core/careerEngine";
import type { CareerEvent, Championship, Year } from "../src/core/careerYear";
import {
  balanceOf,
  nextRaceOf,
  type RaceOfYear,
} from "../src/core/championship";
import { LEVELS, WITHDRAWAL_COST, type SponsorGoal } from "../src/core/ladder";
import {
  careerCatalog,
  careerGameText,
  raceResult,
  resultFileText,
} from "../src/core/fixtures";
import { seriesOf } from "../src/core/series";
import { sponsorsOf } from "../src/core/sponsors";
import type { AppBridge, AppCommand, AppState } from "../src/shared/contracts";
import { LANGUAGES } from "../src/shared/i18n";
import { dateText } from "../src/shared/texts";

const electronPath = createRequire(import.meta.url)(
  "electron",
) as unknown as string;

const CLIO = "Renault Clio Cup";
const MAZDA = "Mazda MX-5 Cup";
const PORSCHE = "Porsche 944 Turbo Cup";
/** On no grid of the two series above. */
const STRANGER = 3001;
const CAR_OF = new Map(
  careerCatalog.series.flatMap(({ seats }) =>
    seats.map(({ liveryId, carId }) => [liveryId, carId]),
  ),
);

let root: string;
let app: ElectronApplication | undefined;

/** Starts the built app with its own settings folder, away from the real one. */
const launch = async (extraEnv: Record<string, string> = {}) => {
  app = await _electron.launch({
    env: {
      ...(process.env as Record<string, string>),
      // Keeps the test away from the player's results, and the game closed
      R3E_CAREER_RESULTS: path.join(root, "UserData", "Log", "Results"),
      ...extraEnv,
    },
    executablePath: electronPath,
    // GitHub's Linux machines do not allow Chromium's sandbox
    args: [
      ".",
      `--user-data-dir=${path.join(root, "user")}`,
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    ],
  });
  // The pictures come from RaceRoom's site: the test never goes there, and only the cars of the
  // Clio Cup have one. Playwright's own route() does not see the requests of an Electron window.
  await app.evaluate(({ protocol }) => {
    protocol.handle("https", ({ url }) =>
      /^https:\/\/game\.raceroom\.com\/store\/image_redirect\?id=10\d\d&size=(thumb|small)$/.test(
        url,
      )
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

/** What the player does and reads. */
const screenOf = (window: Page) => ({
  press: (name: string | RegExp) =>
    window.getByRole("button", { name, exact: true }).click(),
  /** The yes of the dialog that asks before an action. */
  agree: (name: string) =>
    window
      .getByRole("dialog")
      .getByRole("button", { name, exact: true })
      .click(),
  heading: (name: string | RegExp) =>
    window.getByRole("heading", { name }).waitFor(),
  text: (text: string | RegExp) => window.getByText(text).first().waitFor(),
  open: (name: string) =>
    window.getByRole("link", { name, exact: true }).first().click(),
});

/** A control that disappears must leave the focus here, not at the start of the page. */
const expectFocusOn = (target: Locator) =>
  vi.waitFor(
    async () =>
      expect(
        await target.evaluate((element) => element === document.activeElement),
      ).toBe(true),
    // The usual second is too short for a slow computer
    { timeout: 10_000 },
  );

/** What the player cannot see: the ids that go in the result files. */
const getCareer = async (window: Page) => {
  const state = await window.evaluate(() =>
    (
      globalThis as unknown as { app: { getState: () => Promise<AppState> } }
    ).app.getState(),
  );
  if (state.status !== "ready") throw new Error(`state is ${state.status}`);
  return state.career;
};

/** The name of the sponsor that asks for this, in the running winter. */
const sponsorIn = async (window: Page, goal: SponsorGoal) => {
  const { seed, year } = await getCareer(window);
  return sponsorsOf(seed, year.number)[goal].name;
};

/** For what takes long on the screens. */
const send = async (window: Page, command: AppCommand) =>
  expect(
    await window.evaluate(
      (sent) => (globalThis as unknown as { app: AppBridge }).app.send(sent),
      command,
    ),
  ).toEqual({ ok: true });

/** Chooses two series and all the tracks. */
const startWithTwoSeries = async (window: Page) => {
  await screenOf(window).press("Choose by hand");
  await window.getByLabel("Driver name").fill("Ada");
  await window.getByRole("checkbox", { name: CLIO, exact: true }).check();
  await window.getByRole("checkbox", { name: MAZDA, exact: true }).check();
  await window
    .getByRole("group", { name: "Tracks you own" })
    .getByRole("button", { name: "Select all" })
    .click();
  await window.getByRole("button", { name: "Start the career" }).click();
  await screenOf(window).heading(/: choose your championships$/);
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-app-"));
  const data = path.join(root, "game", "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(path.join(data, "r3e-data.json"), careerGameText());
  await mkdir(path.join(root, "user"));
  await writeFile(
    path.join(root, "user", "settings.json"),
    // The tests read English, whatever the language of the computer
    JSON.stringify({ gameFolder: path.join(root, "game"), language: "en" }),
  );
});

afterEach(async () => {
  await app?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

it("opens on a new career when the game is known", async () => {
  const window = await launch();
  const { press, heading, text, open } = screenOf(window);
  await heading("Start a career");
  // The manual is there before any career, and the footer says which version this is
  await open("Help");
  await heading("Getting started");
  expect(await window.locator("article strong").innerText()).toBe(
    "you are bankrupt and the career ends",
  );
  await open("Home");
  await heading("Start a career");
  await text(`v${version}`);
  await press("Choose by hand");
  await expectFocusOn(window.getByRole("heading", { level: 1 }));
  const start = window.getByRole("button", { name: "Start the career" });
  expect(await start.isDisabled()).toBe(true);
  await text("Choose at least one car of a level 1 series.");
  await text("A career needs 4 more track layouts.");

  // One car of the two: the box of the series is mixed, and a click takes them all
  const clio = window.getByRole("checkbox", { name: CLIO, exact: true });
  await window.getByLabel(`${CLIO}: 0 of 2 cars`).click();
  await window.getByRole("checkbox", { name: "Car 1050" }).check();
  await window.getByLabel(`${CLIO}: 1 of 2 cars`).waitFor();
  expect(
    await clio.evaluate((box) => (box as HTMLInputElement).indeterminate),
  ).toBe(true);
  await clio.click();
  await window.getByLabel(`${CLIO}: 2 of 2 cars`).waitFor();
  await press("Select none: Level 1");
  await window.getByLabel(`${CLIO}: 0 of 2 cars`).waitFor();

  // The dev policy is looser: it must never reach the built app
  expect(
    await window
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content"),
  ).toBe(
    "default-src 'self'; img-src 'self' https://game.raceroom.com https://game.raceroomracing.com https://storage.ko-fi.com; script-src 'self' https://storage.ko-fi.com https://ko-fi.com; style-src 'self' 'unsafe-inline' https://storage.ko-fi.com https://ko-fi.com; frame-src https://storage.ko-fi.com https://ko-fi.com; connect-src 'self' https://storage.ko-fi.com https://ko-fi.com",
  );

  // That policy lets the icons in: without their font every icon is an empty box
  expect(
    await window.evaluate(async () =>
      (await document.fonts.load("1rem bootstrap-icons")).map(
        ({ status }) => status,
      ),
    ),
  ).toEqual(["loaded"]);
  expect(await window.locator("nav i.bi").count()).toBe(2);

  // The window has no frame: its own bar holds the buttons and the language
  const isMaximized = () =>
    app!.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.isMaximized(),
    );
  await press("Maximize or restore");
  await vi.waitFor(async () => expect(await isMaximized()).toBe(true));
  await press("Maximize or restore");
  await vi.waitFor(async () => expect(await isMaximized()).toBe(false));
  await window.getByRole("button", { name: "Close" }).waitFor();
  await press("Language: English");
  await press("Italiano");
  await heading("Inizia una carriera");
}, 60_000);

it("starts from what RaceRoom says the player owns", async () => {
  const [seat] = careerCatalog.series.find(
    ({ id }) => id === "clio-cup",
  )!.seats;
  const tracks = careerCatalog.tracks.slice(0, 4);
  const file = path.join(root, "owned.json");
  await writeFile(
    file,
    JSON.stringify({
      cars: {
        declared: 2,
        pictures: [`local://images/1/carlivery_image_${seat!.liveryId}.webp`],
      },
      tracks: {
        declared: 4,
        pictures: tracks.map(
          ({ id }) =>
            `local://images/${id}/track_fullsizesignatureimage_${id}.webp`,
        ),
      },
    }),
  );
  const window = await launch({ R3E_CAREER_OWNED: file });
  const { press, text } = screenOf(window);
  await press("Import from RaceRoom");
  await text("Read from RaceRoom: 1 cars and 4 tracks.");
  await text("RaceRoom lists 2 cars and 4 tracks");
  await window.getByLabel(`${CLIO}: 1 of 2 cars`).waitFor();
  await window.getByLabel("Driver name").fill("Ada");
  await press("Start the career");
  await screenOf(window).heading(/: choose your championships$/);
  expect((await getCareer(window)).ownedTrackIds).toEqual(
    tracks.map(({ id }) => id),
  );
}, 60_000);

it("plays a year of two championships through the screens", async () => {
  const window = await launch();
  const { press, heading, text, open } = screenOf(window);
  const results = path.join(root, "UserData", "Log", "Results");
  await mkdir(results, { recursive: true });
  /** The player wins against the grid, with the `rivals` given instead of it if any. */
  const finishRace = async (
    { championship, index, round }: RaceOfYear,
    changeRivals = (rivals: number[]) => rivals,
    bestLapMs = 90_000,
  ) => {
    const { seriesId, contract, grid } = championship;
    const { liveryId } = contract;
    const order = [
      liveryId,
      ...changeRivals(grid.filter((id) => id !== liveryId)),
    ];
    const cars = order.map((id) => [id, { carId: CAR_OF.get(id) }]);
    const report = raceResult(order, liveryId, {
      ...Object.fromEntries(cars),
      [liveryId]: { carId: CAR_OF.get(liveryId), bestLapMs },
    });
    // Nobody set a time in the first qualifying
    if (index > 0) report.entries[0]!.qualifyingMs = 89_500;
    await writeFile(
      path.join(results, `${seriesId}_${round.date}_Race1.txt`),
      resultFileText({ ...report, layoutId: round.layoutId }),
    );
  };

  await heading("Start a career");
  await startWithTwoSeries(window);
  const { number: year } = (await getCareer(window)).year;
  await heading(`${year}: choose your championships`);
  await press("See the offers");

  await heading(`Offers for ${year}`);
  await heading("Level 1");
  const offers = window.getByRole("main").getByRole("listitem");
  const datesIn = (offer: Locator) =>
    offer
      .locator("time")
      .evaluateAll((times) =>
        (times as HTMLTimeElement[]).map(({ dateTime }) => dateTime),
      );
  expect(await offers.count()).toBe(2);
  for (const offer of await offers.all())
    expect(await datesIn(offer)).toHaveLength(8);
  await text("On average in the top 16");
  await text("Salary per race");
  await text("Until your reputation reaches 30 no team pays you a salary.");
  // One of the two seats is free, at random
  expect(
    await offers.getByText("Seat with a price", { exact: true }).count(),
  ).toBe(1);
  const sign = window.getByRole("button", { name: "Sign", exact: true });
  expect(await sign.isDisabled()).toBe(true);
  await window.getByRole("checkbox", { name: CLIO }).check();
  await text("1 of 3 seats");
  await window.getByRole("checkbox", { name: MAZDA }).check();
  await text("2 of 3 seats");
  const sponsor = window.getByRole("group", { name: "Sponsor" });
  const sponsored = sponsor.getByLabel("Championship to sponsor");
  await sponsored.selectOption(CLIO);
  const resultsBrand = await sponsorIn(window, "results");
  // One logo for each of the four
  expect(await sponsor.locator("svg").count()).toBe(4);
  await sponsor.getByRole("radio", { name: resultsBrand }).check();
  await text("From the sponsor: €1,000");
  // An unticked seat loses the sponsor, and finds it again
  await window.getByRole("checkbox", { name: CLIO }).uncheck();
  await sponsored.waitFor({ state: "detached" });
  await window.getByRole("checkbox", { name: CLIO }).check();
  expect(await sponsored.locator("option:checked").innerText()).toBe(CLIO);
  // Enter on a choice must not sign either
  await sponsor.getByRole("radio", { name: resultsBrand }).press("Enter");
  // Unticking a seat keeps the length typed for it
  const lengths = window.getByLabel("Race length in minutes");
  for (const length of await lengths.all()) await length.fill("12");
  await window.getByRole("checkbox", { name: MAZDA }).uncheck();
  await window.getByRole("checkbox", { name: MAZDA }).check();
  expect(await lengths.last().inputValue()).toBe("12");
  // Enter confirms a number: it must not sign the contracts
  await lengths.last().press("Enter");
  await window.waitForTimeout(500);
  await heading(/Offers for/);
  await sign.click();
  await window
    .getByRole("dialog")
    .getByText(resultsBrand, { exact: true })
    .waitFor();
  await screenOf(window).agree("Sign");

  await heading("Your contracts");
  for (const [name, count] of [
    [CLIO, 1],
    [MAZDA, 0],
  ] as const)
    for (const mark of [
      window.getByRole("region", { name }).getByText(resultsBrand),
      window.getByRole("region", { name }).locator("svg"),
    ])
      expect(await mark.count()).toBe(count);
  for (const name of [CLIO, MAZDA]) {
    const contract = window.getByRole("region", { name });
    await contract.getByLabel("AI level").fill("95");
    await contract.getByRole("button", { name: "Confirm the level" }).click();
    await screenOf(window).agree("Confirm the level");
    if (name === CLIO)
      // On to the next championship without a level
      await expectFocusOn(
        window.getByRole("region", { name: MAZDA }).getByLabel("AI level"),
      );
  }

  // The last level opens Home: a click before that would be lost
  await window.getByRole("button", { name: "Race", exact: true }).waitFor();
  // A level already saved has nothing to confirm; a correction says that it was saved
  await open("Contracts");
  const clio = window.getByRole("region", { name: CLIO });
  const confirm = clio.getByRole("button", { name: "Confirm the level" });
  await confirm.waitFor();
  expect(await confirm.isDisabled()).toBe(true);
  await clio.getByLabel("AI level").fill("96");
  await confirm.click();
  await screenOf(window).agree("Confirm the level");
  await clio.getByRole("status").getByText("Saved: 96.").waitFor();
  expect(await confirm.isDisabled()).toBe(true);
  expect(await window.getByRole("alert").count()).toBe(0);
  // The car of the seat goes with the name of its championship
  expect(
    await clio.getByRole("heading", { name: CLIO }).locator("img").count(),
  ).toBe(1);
  await open("Home");
  await window.getByText("12 minutes of race").waitFor();
  expect(
    await window
      .getByRole("table", { name: "Championships" })
      .locator("img")
      .count(),
  ).toBe(2);

  /** The next race, once Home shows its date and series. */
  const nextRace = async () => {
    const race = nextRaceOf((await getCareer(window)).year)!;
    const { name } = seriesOf(race.championship.seriesId);
    await text(
      `${name} · Round ${race.index + 1} of 8 · ${dateText("en", race.round.date, "long")}`,
    );
    return { ...race, title: `${name}, round ${race.index + 1}: your result` };
  };
  const waiting = () => text("Waiting for the result");
  const isDoubtful = window.getByRole("heading", {
    name: "Is this the race you drove for the team?",
  });

  const first = await nextRace();
  expect(first.round.date).toBe(
    (await getCareer(window)).year.championships
      .flatMap(({ rounds }) => rounds.map(({ date }) => date))
      .sort()[0],
  );
  await press("Race");
  await waiting();
  // The test never starts the game: the player gets the checklist
  await text("If the race did not start by itself");
  const { liveryId } = first.championship.contract;
  for (const fact of [
    /^Opponents\s*23$/,
    new RegExp(`^Car\\s*Car ${CAR_OF.get(liveryId)}$`),
    new RegExp(`^Livery\\s*#${liveryId} Team `),
  ])
    await window.locator("dl > div").filter({ hasText: fact }).waitFor();
  expect(
    await window.getByRole("button", { name: "Race", exact: true }).count(),
  ).toBe(0);
  await press("Cancel");
  // Both clicks in the same tick: the second comes while the command of the first is at work
  await window
    .getByRole("button", { name: "Race", exact: true })
    .evaluate((button) => {
      (button as HTMLElement).click();
      (button as HTMLElement).click();
    });
  // A file older than the start of the race would be ignored
  await waiting();
  // The player's best lap is 1% slower than the AI's: two levels too high
  await finishRace(
    first,
    (rivals) => [...rivals.slice(0, -1), STRANGER],
    90_900,
  );
  await isDoubtful.waitFor();
  // The question is the only alert: the second click on Race left no error
  expect(await window.getByRole("alert").count()).toBe(1);
  await press("Count it");
  await heading(first.title);
  // The test never reads a real game. 5,000, a seat of 2,500, the advance and the prize of a win
  await text("The damage was not read");
  await text("€6,000");
  const advised =
    (await getCareer(window)).year.championships.find(
      ({ seriesId }) => seriesId === first.championship.seriesId,
    )!.aiLevel! - 2;
  await press(`Use ${advised}`);
  await text(`AI level saved: ${advised}.`);
  expect(
    (await getCareer(window)).year.championships.find(
      ({ seriesId }) => seriesId === first.championship.seriesId,
    )!.aiLevel,
  ).toBe(advised);
  // Two teams and the sponsor wrote at the signing, one team after the race: Home has room for three
  const mail = window.getByRole("link", { name: /^Mail/ });
  const unread = window
    .getByRole("region", { name: "Mail" })
    .getByRole("listitem");
  expect(await mail.getAttribute("aria-label")).toBe("Mail, 4 unread");
  expect(await unread.count()).toBe(3);
  await unread
    .first()
    .getByRole("link", { name: /Victory at/ })
    .click();
  const subject = window.getByRole("heading", { name: /^Victory at/ });
  await expectFocusOn(subject);
  await text("Hi Ada,");
  await text(/^Sporting management, Team/);
  await vi.waitFor(async () =>
    expect(await mail.getAttribute("aria-label")).toBe("Mail, 3 unread"),
  );
  // The letter of the sponsor has its logo and its trade
  const letters = window
    .getByRole("navigation", { name: "Letters" })
    .getByRole("listitem");
  expect(await letters.count()).toBe(4);
  await letters.filter({ hasText: resultsBrand }).getByRole("link").click();
  await heading(`${CLIO}: our agreement`);
  await window.getByRole("article").locator("svg").waitFor();
  await open("Home");
  await vi.waitFor(async () => expect(await unread.count()).toBe(2));
  expect(await unread.filter({ hasText: "Victory" }).count()).toBe(0);

  // One column of the flag for each race of the year, filled when it is done
  const columns = window.locator("main div[aria-hidden=true] > span");
  expect(await columns.count()).toBe(16);
  expect(await columns.and(window.locator("[class*=done]")).count()).toBe(1);

  /** The rows under the headers of the table with this name. */
  const rowsOf = (table: string) =>
    window
      .getByRole("table", { name: table })
      .getByRole("row")
      .filter({ has: window.getByRole("cell") });
  const datesOf = (table: string) => datesIn(rowsOf(table));

  // One row for each championship, and the one that races next is marked
  const { championships } = (await getCareer(window)).year;
  const second = nextRaceOf((await getCareer(window)).year)!;
  expect(await rowsOf("Championships").count()).toBe(2);
  for (const { seriesId, rounds } of championships) {
    const { name } = seriesOf(seriesId);
    const row = rowsOf("Championships").filter({ hasText: name });
    const cells = await row.getByRole("cell").allInnerTexts();
    const next = rounds.find(({ status }) => status === "scheduled")!;
    expect(cells.slice(1)).toEqual([
      ...(seriesId === first.championship.seriesId
        ? ["P1", "1.0", "Top 16", "58"]
        : ["–", "–", "Top 16", "50"]),
      dateText("en", next.date, "short"),
    ]);
    expect(await row.getAttribute("aria-current")).toBe(
      seriesId === second.championship.seriesId ? "true" : null,
    );
  }

  // The whole year by date, then one championship
  await open("Season");
  await heading("Calendar");
  const allDates = championships
    .flatMap(({ rounds }) => rounds.map(({ date }) => date))
    .sort();
  expect(allDates).toHaveLength(16);
  expect(await datesOf("Calendar")).toEqual(allDates);
  expect(await rowsOf("Calendar").nth(0).innerText()).toContain("+€2,500");
  expect(await rowsOf("Calendar").nth(1).getAttribute("aria-current")).toBe(
    "true",
  );
  const filter = window.getByRole("navigation", { name: "Championships" });
  const chosen = filter.locator("[aria-current=page]");
  expect(await chosen.innerText()).toBe("All");
  const { name: firstName } = seriesOf(first.championship.seriesId);
  await filter.getByRole("link", { name: firstName }).click();
  await heading(firstName);
  expect(await window.locator("h1 img").getAttribute("src")).toContain(
    "size=small",
  );
  expect(await chosen.innerText()).toBe(firstName);
  expect(await rowsOf("Calendar").count()).toBe(8);
  // Its own next race is marked, although the other series races before it
  expect(second.championship.seriesId).not.toBe(first.championship.seriesId);
  expect(await rowsOf("Calendar").nth(1).getAttribute("aria-current")).toBe(
    "true",
  );
  await window
    .getByRole("heading", { name: "Championship", exact: true })
    .waitFor();
  // The header and 24 cars, the stranger in place of a rival. The player won
  const standings = window.getByRole("table").last().getByRole("row");
  expect(await standings.count()).toBe(25);
  expect(await standings.nth(1).innerText()).toMatch(/^1\s[^]*Ada/);
  await open("Home");

  const debrief = window.locator("section").filter({
    has: window.getByRole("heading", { name: /: your result$/ }),
  });
  for (let race = 2; race <= 16; race++) {
    const next = await nextRace();
    await press("Race");
    await waiting();
    await finishRace(next);
    // The question of the first race was the only one
    await window
      .getByRole("heading", { name: next.title })
      .or(isDoubtful)
      .waitFor();
    expect(await isDoubtful.count()).toBe(0);
    if (next.championship.seriesId === "clio-cup" && next.index === 7)
      await debrief.getByText("Sponsor+€1,000").waitFor();
  }

  await heading(`${year} is over`);
  // 5,000, a seat of 2,500, 16 wins of 2,500 and twice 1,000 from the sponsor
  await debrief.getByText("€44,500", { exact: true }).waitFor();
  // 2 welcomes, 16 races, 2 championships, 2 of the sponsor and the year, less the 2 opened
  expect(await unread.count()).toBe(3);
  await window.getByRole("link", { name: "Open the mail" }).click();
  await text("Choose a letter to read it.");
  expect(await mail.getAttribute("aria-label")).toBe("Mail, 21 unread");
  expect(await letters.count()).toBe(23);
  await press("Mark all as read");
  await expectFocusOn(
    window.getByRole("heading", { name: "Mail", exact: true }),
  );
  await vi.waitFor(async () =>
    expect(await mail.getAttribute("aria-label")).toBeNull(),
  );
  expect(await window.getByRole("button", { name: /as read$/ }).count()).toBe(
    0,
  );
  expect(await letters.count()).toBe(23);
  await open("Home");
  await text("No unread letters.");
  await press("See the year");
  await open(CLIO);
  await heading("How it went");
  await text("On average in the top 16");
  await text("1.0, target met");
  // Two headers, 8 rounds and 24 cars. The stranger raced in the championship of the first race
  const rows = first.championship.seriesId === "clio-cup" ? 35 : 34;
  await vi.waitFor(async () =>
    expect(await window.getByRole("row").count()).toBe(rows),
  );

  /** A race opened from the calendar: the rows of its three tables. */
  const openRace = async (round: number) => {
    await window
      .getByRole("table")
      .first()
      .getByRole("link")
      .nth(round - 1)
      .click();
    await text(`${year} · ${CLIO} / Round ${round}`);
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
  await open(`${year} · ${CLIO}`);
  await heading("How it went");
  // Nobody set a time in the first qualifying
  expect((await openRace(1))[2]).toBe("");
  await text("No times in this race.");

  // A picture that is missing leaves its space, not a broken image
  const pictures = () =>
    window
      .locator("table img")
      .evaluateAll((images) =>
        (images as HTMLImageElement[]).map(
          (image) =>
            `${image.naturalWidth > 0} ${getComputedStyle(image).visibility}`,
        ),
      );
  await vi.waitFor(async () =>
    expect(await pictures()).toContain("true visible"),
  );
  await open("Season");
  await open(MAZDA);
  await vi.waitFor(async () =>
    expect(await pictures()).toContain("false hidden"),
  );

  await open(CLIO);
  await text("Goal met: €1,000 more.");

  await open("Driver");
  await heading("Ada");
  await text("€44,500");
  // The sponsor was on the Clio Cup
  const isClioFree =
    championships.find(({ seriesId }) => seriesId === "clio-cup")!.contract
      .price === undefined;
  for (const earnings of isClioFree
    ? ["+€22,000", "+€17,500"]
    : ["+€19,500", "+€20,000"])
    await window.getByRole("cell", { name: earnings }).waitFor();
  // The wins of the year opened level 2, where the player has no car
  const { reputation } = await getCareer(window);
  const level = (number: number) =>
    window
      .getByRole("region", { name: "Levels" })
      .getByRole("listitem")
      .filter({ hasText: `Level ${number}` });
  expect(reputation).toBeGreaterThanOrEqual(LEVELS[2].opensAt);
  await level(2).getByText("Open", { exact: true }).waitFor();
  await level(2).getByText("You own no car of this level.").waitFor();
  expect(await level(1).getByRole("link").count()).toBe(0);
  await level(2).getByRole("link").click();
  await heading("Owned content");

  // A car bought now is in the new offers
  await open("Home");
  await open("Update them before the new offers");
  await heading("Owned content");
  await window.getByRole("checkbox", { name: PORSCHE, exact: true }).check();
  await press("Save");
  await text("Saved.");
  await heading("Owned content");
  await open("Contracts");
  await press(`Start ${year + 1}`);

  await heading(`Offers for ${year + 1}`);
  await expectFocusOn(
    window.getByRole("heading", { name: `Offers for ${year + 1}` }),
  );
  // The letters of the year before leave the list, until the player asks for them
  await mail.click();
  await vi.waitFor(async () => expect(await letters.count()).toBe(1));
  await press("Show past years (23)");
  expect(await letters.count()).toBe(24);
  await expectFocusOn(letters.nth(1).getByRole("link"));
  await open("Contracts");
  await window.getByText("Your current team").nth(1).waitFor();
  const renewals = offers.filter({ hasText: "Your current team" });
  expect(await renewals.count()).toBe(2);
  for (const renewal of await renewals.all())
    await renewal.getByRole("checkbox").check();
  await window.getByRole("checkbox", { name: PORSCHE }).check();
  await text("3 of 3 seats");
  const winter = (await getCareer(window)).year.offers;
  const { seriesId: earliest } = winter
    .filter(({ isRenewal }) => isRenewal)
    .sort((a, b) => a.rounds[0]!.date.localeCompare(b.rounds[0]!.date))[0]!;
  await sponsored.selectOption(seriesOf(earliest).name);
  await sponsor
    .getByRole("radio", { name: await sponsorIn(window, "reliability") })
    .check();
  await sign.click();
  await screenOf(window).agree("Sign");
  await heading("Your contracts");

  // Before its first result a championship is left for nothing, and disappears
  const contractOf = (name: string) => window.getByRole("region", { name });
  const withdraw = (name: string) =>
    contractOf(name).getByRole("button", { name: "Withdraw…" });
  const question = (name: string) =>
    window.getByRole("dialog", { name: `Withdraw from ${name}?` });
  await withdraw(PORSCHE).click();
  // The focus is on the no
  await expectFocusOn(question(PORSCHE).getByRole("button", { name: "Stay" }));
  await question(PORSCHE).getByText("so it costs nothing").waitFor();
  await press("Stay");
  await expectFocusOn(withdraw(PORSCHE));
  expect(await question(PORSCHE).count()).toBe(0);
  await withdraw(PORSCHE).click();
  await press("Withdraw");
  await contractOf(PORSCHE).waitFor({ state: "detached" });
  await expectFocusOn(window.getByRole("heading", { name: "Your contracts" }));

  for (const seriesId of ["clio-cup", "mazda-mx5-cup"])
    await send(window, { type: "set-ai-level", seriesId, level: 95 });
  await open("Home");
  const left = await nextRace();
  expect(await rowsOf("Championships").count()).toBe(2);
  await press("Race");
  await waiting();
  await open("Contracts");
  for (const name of [CLIO, MAZDA]) {
    await contractOf(name)
      .getByText("You cannot withdraw while a race waits for its result.")
      .waitFor();
    expect(await withdraw(name).isDisabled()).toBe(true);
  }
  await open("Home");
  await finishRace(left);
  await heading(left.title);

  // Afterwards it has a cost, and keeps the race it had: all the screens say it
  const { seriesId } = left.championship;
  const { name: leftName } = seriesOf(seriesId);
  await open("Contracts");
  await withdraw(leftName).click();
  await question(leftName)
    .getByText(`${WITHDRAWAL_COST} points of reputation`)
    .waitFor();
  await question(leftName)
    .getByText("You also give back €1,000 to the sponsor.")
    .waitFor();
  await press("Withdraw");
  await contractOf(leftName).getByText("Withdrawn").waitFor();
  expect(await withdraw(leftName).count()).toBe(0);
  await open("Home");
  await nextRace();
  await rowsOf("Championships")
    .filter({ hasText: leftName })
    .getByRole("cell", { name: "Withdrawn" })
    .waitFor();
  await open("Season");
  await text(`You withdrew from ${leftName}`);
  expect(await rowsOf("Calendar").count()).toBe(9);
  await filter.getByRole("link", { name: leftName }).click();
  await heading("How it went");
  await text(`You withdrew from ${leftName}`);
  expect(await rowsOf("Calendar").count()).toBe(1);
  expect(await window.getByText("target met").count()).toBe(0);

  // The races on a track that the player removes move to another, on the same dates
  await filter.getByRole("link", { name: "All" }).click();
  await heading("Calendar");
  const { layoutId } = nextRaceOf((await getCareer(window)).year)!.round;
  const { name: track } = careerCatalog.tracks.find(({ layouts }) =>
    layouts.some(({ id }) => id === layoutId),
  )!;
  const dates = await datesOf("Calendar");
  const racesThere = rowsOf("Calendar")
    .filter({ hasNot: window.getByRole("link") })
    .filter({ hasText: `${track}, ` });
  expect(await racesThere.count()).toBeGreaterThan(0);
  await open("Driver");
  await open("Owned content");
  await window.getByRole("checkbox", { name: track, exact: true }).uncheck();
  await press("Save");
  await text("Saved.");
  await open("Season");
  await heading("Calendar");
  expect(await datesOf("Calendar")).toEqual(dates);
  expect(await racesThere.count()).toBe(0);

  // A past year opens from the list of the driver
  await open("Driver");
  await open(CLIO);
  await heading("How it went");
  expect((await openRace(8))[0]).toContain("15:00.000");
}, 180_000);

it("keeps many careers, and takes them to another installation", async () => {
  const exported = path.join(root, "careers.json");
  /** The dialogs of Windows, answered with that file. */
  const answerDialogs = () =>
    app!.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, exported);
  // A damaged save of the version with one career is listed, and nothing else
  await writeFile(path.join(root, "user", "career.json"), "{");

  let window = await launch();
  let { press, heading, text, open } = screenOf(window);
  await heading("Start a career");
  await text("The save and its backup are damaged and cannot be opened.");
  await startWithTwoSeries(window);

  await open("Careers");
  await heading("Ada");
  await press(/^Delete: Career \d{4}-\d\d-\d\d$/);
  await expectFocusOn(
    window
      .getByRole("dialog", { name: /^Delete Career/ })
      .getByRole("button", { name: "Cancel" }),
  );
  await press("Delete");
  await text("Open now");
  // The other one says it before the deletion ends
  await vi.waitFor(async () =>
    expect(await window.getByRole("heading", { level: 2 }).count()).toBe(1),
  );

  await press("Rename: Ada");
  await window.getByLabel("Career name").fill("From Clio to GT3");
  await press("Save");
  await heading("From Clio to GT3");
  await expectFocusOn(
    window.getByRole("button", { name: "Rename: From Clio to GT3" }),
  );

  // The second career starts from the choices of the first
  await press("New career…");
  await heading("Start a career");
  await press("Choose by hand");
  await window.getByLabel("Driver name").fill("Bo");
  await press("Start the career");
  await heading(/: choose your championships$/);
  expect((await getCareer(window)).driverName).toBe("Bo");
  await open("Careers");
  await press("Open: From Clio to GT3");
  await heading(/: choose your championships$/);
  expect((await getCareer(window)).driverName).toBe("Ada");

  await answerDialogs();
  await open("Careers");
  await press("Export careers…");
  await text("2 careers exported.");
  await app!.close();

  // The same computer after Windows was installed again
  await rm(path.join(root, "user", "careers"), { recursive: true });
  window = await launch();
  ({ press, heading, text, open } = screenOf(window));
  await heading("Start a career");
  await answerDialogs();
  await press("Import careers…");
  await text("2 careers added.");
  await press("Open: Bo");
  await heading(/: choose your championships$/);
  expect((await getCareer(window)).driverName).toBe("Bo");
}, 90_000);

it("asks again for the tracks that a game update took, and sells a seat", async () => {
  const career = startCareer(
    {
      createdAt: "2026-12-28T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  // Three level 1 series: the second is for sale and races on the days of the first, the third
  // costs too much
  const [first, clash, dear] = career.year.offers;
  // Two years ago there was no championship, last year a seat was bought
  const bought: Championship = {
    seriesId: first!.seriesId,
    contract: { ...first!.contract, price: 3000 },
    grid: first!.grid,
    aiLevel: 95,
    rounds: first!.rounds.map((round) => ({
      ...round,
      status: "done",
      attempts: 1,
      report: raceResult(first!.grid, first!.contract.liveryId),
    })),
  };
  const pastYear = (number: number, championships: Championship[]): Year => ({
    number,
    phase: "finished",
    offers: [],
    championships,
    result: { reputation: 20 },
  });
  const history = [pastYear(2024, []), pastYear(2025, [bought])];
  clash!.turn = first!.turn;
  delete first!.contract.price;
  clash!.contract.price = 2000;
  dear!.contract.price = 6000;
  first!.rounds[0]!.layoutId = 9999;
  await writeFile(
    path.join(root, "user", "career.json"),
    JSON.stringify({ ...career, history, ownedTrackIds: [9999] }),
  );
  const nameOf = (offer = first) => seriesOf(offer!.seriesId).name;

  const window = await launch();
  const { press, heading, text, open } = screenOf(window);
  await heading("Update your cars and tracks");
  const save = window.getByRole("button", { name: "Save" });
  expect(await save.isDisabled()).toBe(true);
  await text("A career needs 4 more track layouts.");
  await window
    .getByRole("group", { name: "Tracks you own" })
    .getByRole("button", { name: "Select all" })
    .click();
  await save.click();
  await press("See the offers");

  const seat = (offer = first) =>
    window.getByRole("checkbox", { name: nameOf(offer) });
  const offerOf = (offer = first) =>
    window.getByRole("listitem").filter({ has: seat(offer) });
  await text("Price of the seat");
  await text("One gives you its seat for free, the others ask for €2,500.");
  expect(await window.getByText("Free seat", { exact: true }).count()).toBe(1);
  await text("You have €5,000: €1,000 short.");
  // The advance of a sponsor can pay what is missing
  const sign = window.getByRole("button", { name: "Sign", exact: true });
  const choose = (name: string) =>
    window
      .getByRole("group", { name: "Sponsor" })
      .getByRole("radio", { name })
      .check();
  const missing = offerOf(dear).getByText("€1,000 short");
  await seat(dear).check();
  expect(await missing.count()).toBe(1);
  expect(await sign.isDisabled()).toBe(true);
  await choose(await sponsorIn(window, "clean"));
  expect(await sign.isEnabled()).toBe(true);
  expect(await missing.count()).toBe(0);
  await choose("No sponsor");
  expect(await sign.isDisabled()).toBe(true);
  await seat(dear).uncheck();

  // A car removed in winter leaves its offer in the list, closed
  await open("Driver");
  const levels = window
    .getByRole("region", { name: "Levels" })
    .getByRole("listitem");
  await levels.first().waitFor();
  expect(await levels.count()).toBe(5);
  expect(await levels.nth(0).innerText()).toMatch(/^Level 1\s+Open$/);
  expect(await levels.nth(1).innerText()).toMatch(
    new RegExp(`^Level 2\\s+Opens at ${LEVELS[2].opensAt} of reputation$`),
  );
  await open("Owned content");
  await open("Back");
  await heading("Ada");
  await open("Owned content");
  await text("The offers of this winter are already open");
  await press("Select none: Level 1");
  await text("Choose at least one car of a level 1 series.");
  expect(await save.isDisabled()).toBe(true);
  await press("Select all: Level 1");
  const dearCar = window.getByRole("checkbox", {
    name: nameOf(dear),
    exact: true,
  });
  await dearCar.uncheck();
  await save.click();
  await text("Saved.");
  // A change after saving is not saved yet
  await dearCar.check();
  await window.getByText("Saved.").waitFor({ state: "detached" });
  await open("Contracts");
  await text("You do not own this car");
  expect(await seat(dear).isDisabled()).toBe(true);

  await seat().check();
  await text(`Same dates as ${nameOf()}`);
  expect(await seat(clash).isDisabled()).toBe(true);
  // A ticked seat can always be left
  await seat().uncheck();
  expect(await seat(clash).isEnabled()).toBe(true);
  await seat(clash).check();
  await text("1 of 3 seats · To pay when signing: €2,000");
  await choose(await sponsorIn(window, "clean"));
  await press("Sign");
  await screenOf(window).agree("Sign");
  await heading("Your contracts");
  await window
    .getByRole("region", { name: nameOf(clash) })
    .getByText("Price of the seat€2,000")
    .waitFor();
  await text("Hits: 0 of 4");

  await open("Driver");
  await text("There is no championship in 2024.");
  await open(nameOf());
  await heading("How it went");
  await text("Price of the seat-€3,000");

  // Out of the only championship before its first race: the price comes back and the year is over
  await open("Contracts");
  await press("Withdraw…");
  await text("You get back the €2,000 paid for the seat.");
  await text("The advance of the sponsor goes back.");
  await press("Withdraw");
  await heading(`${career.year.number} is over`);
  await text(`There is no championship in ${career.year.number}.`);
  await open("Driver");
  await text("€5,000");
  await open("Home");
  await heading(`${career.year.number} is over`);
  await press(`Start ${career.year.number + 1}`);
  await expectFocusOn(
    window.getByRole("heading", {
      name: `Offers for ${career.year.number + 1}`,
    }),
  );
}, 60_000);

it.each([0, 1])(
  "keeps the sponsor on the seat it moved to, offer %i",
  async (dearest) => {
    const career = startCareer(
      {
        createdAt: "2026-12-28T06:00:00.000Z",
        seed: "seed",
        driverName: "Ada",
        ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
          seats.map(({ carId }) => carId),
        ),
        ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
        raceMinutes: 20,
      },
      careerCatalog,
    );
    // The balance is 5,000, and the sponsor of the results gives 4,000 only with a strong team
    const { offers } = career.year;
    for (const { contract } of offers) delete contract.price;
    Object.assign(offers[dearest]!.contract, { band: "strong", price: 7500 });
    await writeFile(
      path.join(root, "user", "career.json"),
      JSON.stringify(career),
    );
    const window = await launch();
    const { press, heading, text } = screenOf(window);
    await press("See the offers");
    const seat = (index: number) =>
      window.getByRole("checkbox", {
        name: seriesOf(offers[index]!.seriesId).name,
      });
    const sign = window.getByRole("button", { name: "Sign", exact: true });
    const short = window.getByText(/ short\.$/);

    // Only the seat for sale is too expensive, not the free ones next to it
    await seat(dearest).check();
    expect(await sign.isDisabled()).toBe(true);
    expect(await short.count()).toBe(1);
    await seat(dearest).uncheck();

    await seat(2).check();
    await window
      .getByRole("radio", { name: await sponsorIn(window, "results") })
      .check();
    await text("From the sponsor: €1,000");
    await seat(dearest).check();
    await seat(2).uncheck();
    await text("From the sponsor: €4,000");
    expect(await sign.isEnabled()).toBe(true);
    await seat(1 - dearest).check();
    await text("From the sponsor: €4,000");
    expect(await short.count()).toBe(0);
    await sign.click();
    await screenOf(window).agree("Sign");
    await heading("Your contracts");
    expect(balanceOf(await getCareer(window))).toBe(1500);
  },
  60_000,
);

it("lends money for a seat to a driver who is not below zero", async () => {
  const career = startCareer(
    {
      createdAt: "2026-12-28T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  // Too dear even with the best sponsor
  const offer = career.year.offers.find(
    ({ contract }) => contract.price !== undefined,
  );
  offer!.contract.price = 10_000;
  career.balance = 500;
  await writeFile(
    path.join(root, "user", "career.json"),
    JSON.stringify(career),
  );
  const window = await launch();
  const { press, heading, text } = screenOf(window);
  // In winter there are no races, and the balance is still there with the way to the bank
  await text("€500");
  await window.getByRole("link", { name: "Balance sheet" }).click();
  await window.getByText("Ask for a loan").waitFor();
  await window.getByRole("link", { name: "Back" }).click();
  await press("See the offers");
  const seat = window.getByRole("checkbox", {
    name: seriesOf(offer!.seriesId).name,
  });
  expect(await seat.isDisabled()).toBe(true);
  await window.getByText("Ask for a loan").click();
  // The buttons are inside the form of the offers: they must not sign
  await press("Take €10,000");
  // A no leaves the bank as it was
  await screenOf(window).agree("Cancel");
  await window.getByRole("dialog").waitFor({ state: "detached" });
  expect((await getCareer(window)).loan).toBeUndefined();
  await press("Take €10,000");
  await screenOf(window).agree("Take €10,000");
  await expectFocusOn(window.getByRole("heading", { name: "Bank" }));
  expect((await getCareer(window)).year.phase).toBe("offers");
  await text("Pay it off now with €10,000");
  await seat.check();
  await press("Sign");
  await heading("Your contracts");
  expect(balanceOf(await getCareer(window))).toBe(500);
}, 60_000);

it("lends money to a driver below zero, once, and ends the career of who falls again", async () => {
  const career = startCareer(
    {
      createdAt: "2026-12-28T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  const offer = career.year.offers.find(
    ({ contract }) => contract.price === undefined,
  )!;
  const { seriesId, contract, grid } = offer;
  const lastOf = (championship: Championship): Championship => ({
    ...championship,
    rounds: championship.rounds.map((round, index) =>
      index > 0
        ? round
        : {
            ...round,
            status: "done",
            attempts: 1,
            report: raceResult(
              [
                ...grid.filter((id) => id !== contract.liveryId),
                contract.liveryId,
              ],
              contract.liveryId,
            ),
            // The driver pays half of 22,000
            damage: {
              parts: {
                engine: 2,
                transmission: 0.4,
                aerodynamics: 0,
                suspension: 0,
              },
              hits: 2,
            },
          },
    ),
  });
  const events: CareerEvent[] = [
    {
      type: "contracts-signed",
      seats: [{ seriesId, liveryId: contract.liveryId }],
    },
    { type: "ai-level-set", seriesId, level: 95 },
  ];
  const signed = events.reduce(
    (each, event) => applyCareerEvent(each, event, careerCatalog),
    career,
  );
  const broke = {
    ...signed,
    year: {
      ...signed.year,
      championships: signed.year.championships.map(lastOf),
    },
  };
  const save = path.join(root, "user", "career.json");
  await writeFile(save, JSON.stringify(broke));

  let window = await launch();
  let { press, heading, text, open } = screenOf(window);
  await heading("You are below zero");
  await text("You are €6,000 short.");
  expect(await window.getByRole("button", { name: "Race" }).count()).toBe(0);
  const loan = (amount: string) =>
    window.getByRole("button", { name: `Take ${amount}` });
  expect(await loan("€5,000").isDisabled()).toBe(true);
  await text("Not enough to cover it.");
  await text("€688, 16 times");
  // On a slow computer the answer comes before the loan is on the page
  const devTools = await window.context().newCDPSession(window);
  await devTools.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await loan("€10,000").click();
  await screenOf(window).agree("Take €10,000");
  await expectFocusOn(window.getByRole("heading", { level: 1 }));
  await devTools.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await window.getByRole("button", { name: "Race" }).waitFor();
  expect(balanceOf(await getCareer(window))).toBe(4000);
  // What is left to give back stays in Home, the payoff is in the balance sheet
  await text("€11,000");
  const balanceSheet = () =>
    window.getByRole("link", { name: "Balance sheet" }).click();
  await balanceSheet();
  await text("Pay it off now with €10,000, and you save the €1,000");
  await text("You are €6,000 short.");
  const payOff = () => window.getByRole("button", { name: "Pay off the loan" });
  expect(await payOff().isDisabled()).toBe(true);
  // Back goes where the player came from
  await window.getByRole("link", { name: "Back" }).click();
  await window.getByRole("button", { name: "Race" }).waitFor();
  await open("Driver");
  await text("€11,000");
  await balanceSheet();
  await heading("Balance sheet");
  await window.getByRole("cell", { name: "Loan received" }).waitFor();
  await window.getByRole("checkbox", { name: "Group by year" }).check();
  await heading("2026");
  await window.getByRole("row", { name: "Loan received +€10,000" }).waitFor();
  await window.getByRole("link", { name: "Back" }).click();
  await heading("Ada");
  const saved = await getCareer(window);
  await app!.close();

  // The first instalment is paid, and there is just the money for the rest
  const [id] = await readdir(path.join(root, "user", "careers"));
  const file = path.join(root, "user", "careers", id!, "career.json");
  const paid = structuredClone(saved);
  paid.loan!.paid = 1;
  paid.year.championships[0]!.rounds[0]!.instalment = 688;
  paid.balance += 688 + 9375 - balanceOf(saved);
  await writeFile(file, JSON.stringify(paid));
  window = await launch();
  ({ press, heading, text, open } = screenOf(window));
  await text("Loan instalment-€688");
  await window.getByRole("link", { name: "Balance sheet" }).click();
  await text("Pay it off now with €9,375, and you save the €937");
  await payOff().click();
  await expectFocusOn(window.getByRole("heading", { name: "Bank" }));
  // Another one can be asked for at once
  await window.getByText("Ask for a loan").waitFor();
  expect(await payOff().count()).toBe(0);
  const free = await getCareer(window);
  expect([free.loan, balanceOf(free)]).toEqual([undefined, 0]);
  await app!.close();

  // As if the next repairs had cost all the money of the loan, and more
  await writeFile(
    file,
    JSON.stringify({ ...saved, balance: saved.balance - 4001 }),
  );
  window = await launch();
  ({ press, heading, text, open } = screenOf(window));
  await heading("Bankrupt");
  await text("Ada cannot pay the bank and retires.");
  expect(await window.getByRole("button", { name: "Race" }).count()).toBe(0);
  await open("Contracts");
  await heading("Your contracts");
  expect(await window.getByRole("button", { name: "Withdraw…" }).count()).toBe(
    0,
  );
  await open("Careers");
  await text("· Bankrupt");
  await press("New career…");
  await heading("Start a career");
}, 60_000);

it("offers a new version of the app and shows its download", async () => {
  const window = await launch();
  const { press, heading, text } = screenOf(window);
  await heading("Start a career");
  // Only an installed app looks for updates: here the state says that there is one
  const state = await window.evaluate(() =>
    (globalThis as unknown as { app: AppBridge }).app.getState(),
  );
  const showUpdate = (update: AppState["update"]) =>
    app!.evaluate(
      ({ BrowserWindow }, next) =>
        BrowserWindow.getAllWindows()[0]!.webContents.send("app:state", next),
      { ...state, update },
    );
  const dialog = window.getByRole("dialog");
  const update = window.getByRole("button", { name: "Update", exact: true });

  await showUpdate({ version: "9.9.9" });
  await dialog.getByText(/^Version 9\.9\.9 is available\./).waitFor();
  await press("Later");
  await dialog.waitFor({ state: "detached" });
  await update.click();
  await window.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await expectFocusOn(update);

  // The app itself knows of no update, so it refuses: the player reads why and can try again
  await update.click();
  await press("Download and install");
  await window.getByRole("alert").waitFor();
  await dialog.waitFor({ state: "detached" });

  await app!.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler("app:command");
    ipcMain.handle("app:command", () => new Promise(() => {}));
  });
  await update.click();
  await press("Download and install");
  await showUpdate({ version: "9.9.9", percent: 41.6 });
  await text("42% downloaded");
  // Twice: the browser closes most dialogs at the second one
  await window.keyboard.press("Escape");
  await window.keyboard.press("Escape");
  await heading("Downloading the update");
}, 60_000);

it("keeps the whole title bar in a narrow window, in every language", async () => {
  const career = startCareer(
    {
      createdAt: "2026-12-28T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  career.messages = Array.from({ length: 23 }, (_, index) => ({
    id: `offers-${index}`,
    year: 2026,
    kind: "offers-open",
    params: { offers: 3 },
    read: false,
  }));
  await writeFile(
    path.join(root, "user", "career.json"),
    JSON.stringify(career),
  );
  const window = await launch();
  await window.getByRole("link", { name: "Mail, 23 unread" }).waitFor();
  await window.setViewportSize({ width: 900, height: 520 });
  await window.getByRole("link", { name: "Mail, 23 unread" }).click();
  await window.getByRole("heading", { name: "Mail", exact: true }).waitFor();
  // Only the page under the title bar scrolls, never the window
  expect(
    await window.evaluate(
      () => document.documentElement.scrollHeight - innerHeight,
    ),
  ).toBe(0);
  const menus = new Set<string>();
  for (const { code } of LANGUAGES) {
    // The real command: the window asks for the state again when the language changes
    await send(window, { type: "set-language", language: code });
    await window.locator(`html[lang=${code}]`).waitFor();
    const update = window.locator("header button[title*='9.9.9']");
    await vi.waitFor(
      async () => {
        await app!.evaluate(
          ({ BrowserWindow }, state) =>
            BrowserWindow.getAllWindows()[0]!.webContents.send(
              "app:state",
              state,
            ),
          {
            ...(await window.evaluate(() =>
              (globalThis as unknown as { app: AppBridge }).app.getState(),
            )),
            update: { version: "9.9.9" },
          },
        );
        expect(await update.count()).toBe(1);
      },
      { timeout: 10_000, interval: 200 },
    );
    menus.add(await window.locator("header nav").innerText());
    // The smallest window, then just over each width at which the bar changes
    for (const width of [900, 1041, 1409]) {
      await window.setViewportSize({ width, height: 520 });
      const room = await window.locator("header").evaluate((bar) => {
        const menu = bar.querySelector("nav")!.getBoundingClientRect();
        const controls = bar.lastElementChild!.getBoundingClientRect();
        const links = [...bar.querySelectorAll("nav a, button")];
        return {
          width: innerWidth,
          right: controls.right,
          gap: controls.left - menu.right,
          // A word that wraps is taller than the bar
          cut: links.filter(
            (link) =>
              link.scrollWidth > link.clientWidth ||
              link.scrollHeight > bar.clientHeight,
          ).length,
        };
      });
      expect(room, `${code} at ${width}`).toMatchObject({ width, cut: 0 });
      expect(room.right, `${code} at ${width}`).toBeLessThanOrEqual(width);
      expect(room.gap, `${code} at ${width}`).toBeGreaterThanOrEqual(0);
    }
  }
  // Each language was really on the screen
  expect(menus.size).toBe(LANGUAGES.length);
}, 60_000);
