import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Damage } from "../core/damage";
import { gameDataText, raceResult, resultFileText } from "../core/fixtures";
import type { RaceReport } from "../core/raceReport";
import { CLIO_CUP } from "../core/series";
import type { AppCommand, AppState } from "../shared/contracts";
import { createAppHost, type AppHost } from "./appHost";
import { loadCareer } from "./careerFile";

let root: string;
let states: AppState[];
let hosts: AppHost[];
let launched: string[];
let notified: string[];
/** What each damage reader finds, in the order they are created. None: nothing was read. */
let damages: (Damage | undefined)[];
/** What the reader at work has found so far. */
let found: Damage | undefined;
/** The readers at work now, by layout. */
let reading: number[];

const DAMAGE: Damage = {
  parts: { engine: 0.3, transmission: 0, aerodynamics: 1, suspension: 0 },
  hits: 2,
};

const userData = () => path.join(root, "user");
const results = () => path.join(root, "results");

const install = async (folder: string, text = gameDataText()) => {
  const data = path.join(root, folder, "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(path.join(data, "r3e-data.json"), text);
};

const installGame = (extraTracks = 4) =>
  install(
    "steam/steamapps/common/RaceRoom Racing Experience",
    gameDataText(CLIO_CUP.classId, extraTracks),
  );

const createHost = (chosen?: string, chosenResult?: string) => {
  const host = createAppHost({
    userDataFolder: userData(),
    resultsFolder: results(),
    aiAdaptationFile: path.join(root, "aiadaptation.xml"),
    findSteamFolders: async () => [path.join(root, "steam")],
    preferredLanguages: ["en-US"],
    chooseFolder: async () => chosen && path.join(root, chosen),
    chooseResultFile: async () => chosenResult,
    launch: async (address) => {
      launched.push(address);
      return "automatic";
    },
    createDamageReader: (layoutId) => {
      found = damages.shift();
      return {
        start: () => reading.push(layoutId),
        stop: () => reading.splice(reading.indexOf(layoutId), 1),
        damage: () => found,
      };
    },
    notify: (title, body) => notified.push(`${title}: ${body}`),
    onState: (state) => states.push(state),
    // Result files are written right after the launch: leave room for the clock
    now: () => Date.now() - 1000,
    newSeed: () => "seed",
    watchIntervalMs: 20,
  });
  hosts.push(host);
  return host;
};

const ready = async (host: AppHost) => {
  const state = await host.getState();
  if (state.status !== "ready") throw new Error(`state is ${state.status}`);
  return state;
};

const roundOf = async (host: AppHost) =>
  (await ready(host)).career.season.rounds[0]!;

const send = async (host: AppHost, command: AppCommand) =>
  expect(await host.handle(command)).toEqual({ ok: true });

const newCareer: AppCommand = {
  type: "create-career",
  driverName: "Ada",
  ownedTrackIds: [100, 101, 102, 103],
  raceMinutes: 20,
};

/** A career with a contract, waiting for the result of its first race. */
const racing = async (chosenResult?: string) => {
  await installGame();
  const host = createHost(undefined, chosenResult);
  await send(host, newCareer);
  const { liveryId } = (await ready(host)).career.season.offers[0]!;
  await send(host, { type: "accept-contract", liveryId });
  await send(host, { type: "set-ai-level", level: 95 });
  await send(host, { type: "race" });
  const { layoutId } = await roundOf(host);
  return { host, liveryId, layoutId };
};

const writeResult = async (name: string, report: RaceReport) => {
  await mkdir(results(), { recursive: true });
  await writeFile(path.join(results(), name), resultFileText(report));
};

/** The player in `liveryId` finishes first of the two cars. */
const win = (layoutId: number, liveryId: number): RaceReport => ({
  ...raceResult([liveryId, 3 - liveryId], liveryId),
  layoutId,
});

const becomes = (host: AppHost, status: string) =>
  vi.waitFor(async () => expect((await roundOf(host)).status).toBe(status));

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
  states = [];
  hosts = [];
  launched = [];
  notified = [];
  damages = [];
  reading = [];
});

afterEach(async () => {
  hosts.forEach((host) => host.close());
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

describe("app host: finding the game", () => {
  it("is ready for a new career when the game is found", async () => {
    await installGame(0);
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      catalog: { seriesName: "Renault Clio Cup" },
    });
  });

  it("uses the folder chosen by the player and remembers it", async () => {
    await install("mine");
    const host = createHost("mine");
    expect(await host.getState()).toMatchObject({ status: "game-not-found" });
    await send(host, { type: "locate-game" });
    expect(states).toMatchObject([{ status: "no-career" }]);
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      gameFolder: path.join(root, "mine"),
    });
  });

  it("explains a wrong folder and changes nothing", async () => {
    const host = createHost("wrong");
    const result = await host.handle({ type: "locate-game" });
    expect(result).toMatchObject({ ok: false });
    expect(states).toEqual([]);
  });

  it("does nothing when the player cancels", async () => {
    await send(createHost(), { type: "locate-game" });
    expect(states).toEqual([]);
  });

  it("finds a game installed while the app is open", async () => {
    const host = createHost();
    await host.getState();
    await installGame(0);
    await host.handle({ type: "search-again" });
    expect(states).toMatchObject([{ status: "no-career" }]);
  });

  it.each([
    ["without the series", gameDataText(1)],
    ["with an unreadable data file", "{"],
  ])("asks to update a game %s", async (_case, text) => {
    await install("steam/steamapps/common/RaceRoom Racing Experience", text);
    expect(await createHost().getState()).toMatchObject({
      status: "game-outdated",
    });
  });
});

describe("app host: language", () => {
  it("keeps the chosen language and the chosen folder", async () => {
    await install("mine");
    const host = createHost("mine");
    expect(await host.getState()).toMatchObject({ language: "en" });
    await send(host, { type: "set-language", language: "it" });
    expect(states).toMatchObject([{ language: "it" }]);
    // Saving the folder must not lose the language
    await send(host, { type: "locate-game" });
    const next = createHost();
    expect(await next.getState()).toMatchObject({
      language: "it",
      status: "no-career",
    });
    expect(await next.handle({ type: "race" })).toEqual({
      ok: false,
      message: "Non c’è nessuna carriera aperta.",
    });
  });

  it("refuses a language it does not speak", async () => {
    const command = { type: "set-language", language: "xx" } as never;
    expect(await createHost().handle(command)).toMatchObject({ ok: false });
    expect(states).toEqual([]);
  });
});

describe("app host: career", () => {
  it("imports the result of a race, saves it and notifies", async () => {
    const { host, liveryId, layoutId } = await racing();
    expect(launched).toHaveLength(1);
    expect(await ready(host)).toMatchObject({ launch: "automatic" });

    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
    expect(notified).toEqual([expect.stringContaining("Round 1: P1.")]);
    expect((await ready(host)).launch).toBeUndefined();
    expect(await loadCareer(userData())).toMatchObject({
      career: {
        season: { rounds: [{ status: "done" }, {}, {}, {}, {}, {}, {}, {}] },
      },
    });
  });

  it("saves the damage read during the race", async () => {
    damages = [DAMAGE];
    const { host, liveryId, layoutId } = await racing();
    expect(reading).toEqual([layoutId]);
    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
    expect((await roundOf(host)).damage).toEqual(DAMAGE);
    expect(reading).toEqual([]);
  });

  it("saves a result without damage when nothing was read", async () => {
    const { host, liveryId, layoutId } = await racing();
    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
    const loaded = await loadCareer(userData());
    if (loaded.kind !== "career") throw new Error(loaded.kind);
    expect(loaded.career.season.rounds[0]).not.toHaveProperty("damage");
  });

  it("forgets the damage of a cancelled race", async () => {
    damages = [DAMAGE, undefined];
    const { host, liveryId, layoutId } = await racing();
    await send(host, { type: "cancel-race" });
    expect(reading).toEqual([]);
    await send(host, { type: "race" });
    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
    expect((await roundOf(host)).damage).toBeUndefined();
  });

  it("keeps the damage of a doubtful result while it waits", async () => {
    damages = [DAMAGE];
    const { host, liveryId, layoutId } = await racing();
    await writeResult("Race1.txt", win(layoutId, 3 - liveryId));
    await vi.waitFor(async () =>
      expect((await ready(host)).doubtfulResult).toBeDefined(),
    );
    // The player has not seen the question yet, and crashes in another race
    found = { ...DAMAGE, hits: 9 };
    await send(host, { type: "resolve-doubtful-result", accept: true });
    expect((await roundOf(host)).damage).toEqual(DAMAGE);
  });

  it("finds a result written while the app was closed", async () => {
    const { host, liveryId, layoutId } = await racing();
    host.close();
    await writeResult("Race1.txt", win(layoutId, liveryId));
    const next = createHost();
    expect(await ready(next)).toMatchObject({ launch: "guided" });
    await becomes(next, "done");
  });

  it("goes on with a race launched by version 0.1", async () => {
    const { host, liveryId, layoutId } = await racing();
    const { career } = await ready(host);
    host.close();
    await writeFile(
      path.join(userData(), "career.json"),
      JSON.stringify({ ...career, schemaVersion: 1, balance: undefined }),
    );
    const next = createHost();
    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(next, "done");
    expect((await ready(next)).career).toMatchObject({
      schemaVersion: 2,
      balance: 5000,
    });
  });

  it("lets a false start be raced again", async () => {
    const { host, liveryId, layoutId } = await racing();
    await writeResult("Race1.txt", {
      ...raceResult([3 - liveryId, liveryId], liveryId, {
        1: { laps: 0, raceTimeMs: undefined },
        2: { laps: 0, raceTimeMs: undefined },
      }),
      layoutId,
    });
    await becomes(host, "scheduled");
    expect(notified).toEqual([expect.stringContaining("before the first lap")]);
  });

  it("lets a false start of a timed race be raced again", async () => {
    const { host, liveryId, layoutId } = await racing();
    // Recorded on 26 December 2026: the others have times the game made up
    await writeResult("Race1.txt", {
      ...raceResult([3 - liveryId, liveryId], liveryId, {
        [liveryId]: { laps: 0, raceTimeMs: undefined },
      }),
      layoutId,
    });
    await becomes(host, "scheduled");
  });

  it("imports the result written over the file made at the start", async () => {
    const { host, liveryId, layoutId } = await racing();
    await writeResult("Race1.txt", { layoutId, entries: [] });
    // Long enough to be read and refused
    await new Promise((resolve) => setTimeout(resolve, 200));
    await writeResult("Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
  });

  it("asks about a doubtful result and keeps waiting when refused", async () => {
    const { host, liveryId, layoutId } = await racing();
    await writeResult("Race1.txt", win(layoutId, 3 - liveryId));
    const asked = () =>
      vi.waitFor(async () =>
        expect((await ready(host)).doubtfulResult?.differences).toEqual([
          "livery",
        ]),
      );
    await asked();
    await send(host, { type: "resolve-doubtful-result", accept: false });
    expect((await ready(host)).doubtfulResult).toBeUndefined();
    expect((await roundOf(host)).status).toBe("awaiting-result");

    await writeResult("2_Race1.txt", win(layoutId, 3 - liveryId));
    await asked();
    await send(host, { type: "resolve-doubtful-result", accept: true });
    expect((await roundOf(host)).status).toBe("done");
  });

  it("ignores an unrelated race", async () => {
    const { host, liveryId, layoutId } = await racing();
    const online = win(layoutId, liveryId);
    online.entries[1]!.userId = 43;
    await writeResult("1_Race1.txt", online);
    await writeResult("2_Race1.txt", win(layoutId, liveryId));
    await becomes(host, "done");
    expect(notified).toHaveLength(1);
    expect(
      states.some((state) => "doubtfulResult" in state && state.doubtfulResult),
    ).toBe(false);
  });

  it("imports a file chosen by the player", async () => {
    const file = () => path.join(root, "chosen.txt");
    const { host, liveryId, layoutId } = await racing(
      path.join(root, "chosen.txt"),
    );
    await writeFile(file(), "not a result");
    expect(await host.handle({ type: "import-result-file" })).toMatchObject({
      ok: false,
    });
    await writeFile(file(), resultFileText(win(layoutId, liveryId)));
    await send(host, { type: "import-result-file" });
    expect((await roundOf(host)).status).toBe("done");
  });

  it("cancels a race", async () => {
    const { host } = await racing();
    await send(host, { type: "cancel-race" });
    expect((await roundOf(host)).status).toBe("scheduled");
    expect((await ready(host)).launch).toBeUndefined();
  });

  it("refuses illegal and unknown commands", async () => {
    const { host } = await racing();
    for (const command of [
      { type: "race" },
      { type: "start-next-season" },
      { type: "format-disk" },
      { ...newCareer, ownedTrackIds: [100] },
      { ...newCareer, driverName: " " },
    ] as AppCommand[])
      expect(await host.handle(command)).toMatchObject({ ok: false });
    expect(launched).toHaveLength(1);
  });

  it("archives the old career when a new one starts", async () => {
    const { host } = await racing();
    await send(host, newCareer);
    expect((await ready(host)).career.season.phase).toBe("offers");
    expect(await readdir(path.join(userData(), "archive"))).toHaveLength(2);
  });

  it("uses the backup of a damaged save", async () => {
    const { host } = await racing();
    host.close();
    await writeFile(path.join(userData(), "career.json"), "{");
    expect(await ready(createHost())).toMatchObject({ fromBackup: true });
  });

  it("does not open a save of a newer version", async () => {
    await installGame();
    await mkdir(userData(), { recursive: true });
    await writeFile(
      path.join(userData(), "career.json"),
      '{"schemaVersion":3}',
    );
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      problem: "career-too-new",
    });
  });

  it("keeps the career in memory until a save succeeds", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    // A folder where the temporary file goes makes the write fail
    const blocker = path.join(userData(), "career.tmp.json");
    await mkdir(blocker);
    const { liveryId } = (await ready(host)).career.season.offers[0]!;
    await send(host, { type: "accept-contract", liveryId });
    expect((await ready(host)).saveError).toContain("could not be saved");

    await rm(blocker, { recursive: true });
    await send(host, { type: "set-ai-level", level: 95 });
    expect((await ready(host)).saveError).toBeUndefined();
  });
});
