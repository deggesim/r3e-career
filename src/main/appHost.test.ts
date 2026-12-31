import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Career, Offer } from "../core/careerYear";
import { nextRaceOf, type RaceOfYear } from "../core/championship";
import type { Damage } from "../core/damage";
import {
  careerCatalog,
  careerGameText,
  raceResult,
  resultFileText,
} from "../core/fixtures";
import type { RaceEntry, RaceReport } from "../core/raceReport";
import { seriesOf } from "../core/series";
import type { AppCommand, AppState } from "../shared/contracts";
import { loadCareer, saveCareer } from "./careerFile";
import type { ImportOutcome } from "./ownedImporter";
import { createAppHost, type AppHost } from "./appHost";

const SEATS = careerCatalog.series.flatMap(({ seats }) => seats);
const CAR_OF = new Map(SEATS.map(({ liveryId, carId }) => [liveryId, carId]));
/** One of the two cars of the Clio Cup. */
const CLIO_CAR = 1000;

let root: string;
let states: AppState[];
let hosts: AppHost[];
let launched: string[];
/** What a launch waits for before it asks whether the race is still wanted, as for a slow menu. */
let menuOpens: Promise<void>;
let notified: string[];
/** The folders moved to the recycle bin. */
let trashed: string[];
/** What each damage reader finds, in the order they are created. None: nothing was read. */
let damages: (Damage | undefined)[];
/** What the reader at work has found so far. */
let found: Damage | undefined;
/** The readers at work now, by layout. */
let reading: number[];
/** Downloads the update and starts its setup. */
let installUpdate: (onProgress: (percent: number) => void) => Promise<void>;

/** What reading the game's menu gives. */
let readOwned: (isWanted: () => boolean) => Promise<ImportOutcome>;

const DAMAGE: Damage = {
  parts: { engine: 0.3, transmission: 0, aerodynamics: 1, suspension: 0 },
  hits: 2,
};

const userData = () => path.join(root, "user");
const results = () => path.join(root, "results");

const install = async (folder: string, text = careerGameText()) => {
  const data = path.join(root, folder, "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(path.join(data, "r3e-data.json"), text);
};

const installGame = (text?: string) =>
  install("steam/steamapps/common/RaceRoom Racing Experience", text);

/** As after a game update. */
const gameWithout = (gone: { liveries?: number[]; tracks?: number[] }) => {
  const data = JSON.parse(careerGameText()) as Record<string, object>;
  for (const kind of ["liveries", "tracks"] as const)
    data[kind] = Object.fromEntries(
      Object.entries(data[kind]!).filter(
        ([id]) => !gone[kind]?.includes(Number(id)),
      ),
    );
  return JSON.stringify(data);
};

/** The file that the player picks to export and to import careers. */
const exportFile = () => path.join(root, "careers.json");
const careerFolder = (id: string) => path.join(userData(), "careers", id);
/** Of the open career. */
const openFolder = async (host: AppHost) =>
  careerFolder((await ready(host)).careerId);

const createHost = (chosen?: string, chosenResult?: string) => {
  const host = createAppHost({
    userDataFolder: userData(),
    resultsFolder: results(),
    aiAdaptationFile: path.join(root, "aiadaptation.xml"),
    findSteamFolders: async () => [path.join(root, "steam")],
    preferredLanguages: ["en-US"],
    chooseFolder: async () => chosen && path.join(root, chosen),
    chooseResultFile: async () => chosenResult,
    chooseCareersFile: async () => exportFile(),
    chooseExportFile: async () => exportFile(),
    trashFolder: async (folder) => {
      trashed.push(folder);
      await rm(folder, { recursive: true });
    },
    launch: async (address, isWanted) => {
      await menuOpens;
      if (isWanted()) launched.push(address);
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
    installUpdate: (onProgress) => installUpdate(onProgress),
    readOwnedPictures: (isWanted) => readOwned(isWanted),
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

const nextOf = async (host: AppHost): Promise<RaceOfYear> =>
  nextRaceOf((await ready(host)).career.year)!;

/** The round of that race, as it is now. */
const roundOf = async (host: AppHost, { championship, index }: RaceOfYear) =>
  (await ready(host)).career.year.championships.find(
    ({ seriesId }) => seriesId === championship.seriesId,
  )!.rounds[index]!;

const send = async (host: AppHost, command: AppCommand) =>
  expect(await host.handle(command)).toEqual({ ok: true });

const newCareer = {
  type: "create-career",
  driverName: "Ada",
  ownedCarIds: [...new Set(CAR_OF.values())],
  ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
  raceFormat: "normal",
} satisfies AppCommand;

const seatIn = ({ seriesId, contract }: Offer) => ({
  seriesId,
  liveryId: contract.liveryId,
});

type Start = {
  game?: string;
  championships?: number;
  career?: Partial<typeof newCareer>;
  chosenResult?: string;
};

/** A career ready for its first race, in one championship or more. */
const signed = async ({
  game,
  championships = 1,
  career,
  chosenResult,
}: Start = {}) => {
  await installGame(game);
  const host = createHost(undefined, chosenResult);
  await send(host, { ...newCareer, ...career });
  const { offers } = (await ready(host)).career.year;
  const seats = offers.slice(0, championships).map(seatIn);
  await send(host, { type: "sign-contracts", seats });
  for (const { seriesId } of seats)
    await send(host, { type: "set-ai-level", seriesId, level: 95 });
  return host;
};

/** The same, waiting for the result of its first race. */
const racing = async (start?: Start) => {
  const host = await signed(start);
  await send(host, { type: "race" });
  return { host, race: await nextOf(host) };
};

const writeResult = async (name: string, report: RaceReport) => {
  await mkdir(results(), { recursive: true });
  await writeFile(path.join(results(), name), resultFileText(report));
};

/** The whole grid finishes, the player first, in the livery `driven`. */
const win = (
  { championship, round }: RaceOfYear,
  driven = championship.contract.liveryId,
  changes: Record<number, Partial<RaceEntry>> = {},
): RaceReport => {
  const order = [driven, ...championship.grid.filter((id) => id !== driven)];
  const entries = order.map((id) => [
    id,
    { carId: CAR_OF.get(id), ...changes[id] },
  ]);
  return {
    ...raceResult(order, driven, Object.fromEntries(entries)),
    layoutId: round.layoutId,
  };
};

/** A rival with the car of the player. */
const rivalOf = ({ championship: { contract, grid } }: RaceOfYear): number =>
  grid.find(
    (id) =>
      id !== contract.liveryId &&
      CAR_OF.get(id) === CAR_OF.get(contract.liveryId),
  )!;

const becomes = (host: AppHost, race: RaceOfYear, status: string) =>
  vi.waitFor(async () =>
    expect((await roundOf(host, race)).status).toBe(status),
  );

/** Launches the next race and wins it. */
const winNext = async (host: AppHost, name: string) => {
  await send(host, { type: "race" });
  const race = await nextOf(host);
  await writeResult(name, win(race));
  await becomes(host, race, "done");
  return race;
};

/** What the game was asked to start. */
const settingsOf = (address: string) =>
  (
    JSON.parse(new URL(address).searchParams.get("data")!) as {
      SingleRaceSettingsNew: { EventSettings: Record<string, unknown> };
    }
  ).SingleRaceSettingsNew.EventSettings;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
  states = [];
  hosts = [];
  launched = [];
  menuOpens = Promise.resolve();
  notified = [];
  trashed = [];
  damages = [];
  reading = [];
  readOwned = async () => ({ failure: "no-menu" });
});

afterEach(async () => {
  vi.restoreAllMocks();
  hosts.forEach((host) => host.close());
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

describe("app host: finding the game", () => {
  it("is ready for a new career when the game is found", async () => {
    await installGame();
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      catalogVersion: 1,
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
    await installGame();
    await host.handle({ type: "search-again" });
    expect(states).toMatchObject([{ status: "no-career" }]);
  });

  it.each([
    [
      "without any series of the ladder",
      JSON.stringify({ liveries: {}, tracks: {} }),
    ],
    ["with an unreadable data file", "{"],
  ])("explains a game %s", async (_case, text) => {
    await installGame(text);
    const host = createHost();
    expect(await host.getState()).toEqual({
      status: "game-outdated",
      gameFolder: expect.stringContaining("RaceRoom Racing Experience"),
      language: "en",
      careers: [],
    });
    expect(await host.getCatalog()).toBeUndefined();
  });

  it("sends the catalog once, and a new version after a reload", async () => {
    const host = await signed();
    const before = await ready(host);
    expect(await host.getCatalog()).toEqual(careerCatalog);
    const { liveryId } = SEATS.at(-1)!;
    await installGame(gameWithout({ liveries: [liveryId] }));
    await send(host, { type: "search-again" });
    expect((await ready(host)).catalogVersion).toBe(before.catalogVersion + 1);
    expect(JSON.stringify(await host.getCatalog())).not.toContain(
      `"liveryId":${liveryId},`,
    );
    expect(JSON.stringify([before, ...states])).not.toContain('"seats"');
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
    const { host, race } = await racing();
    expect(launched).toHaveLength(1);
    expect(await ready(host)).toMatchObject({ launch: "automatic" });

    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
    const { name } = seriesOf(race.championship.seriesId);
    expect(notified).toEqual([
      expect.stringContaining(`: ${name}, round 1: P1.`),
    ]);
    expect((await ready(host)).launch).toBeUndefined();
    const { career } = await ready(host);
    // The file leaves out what is undefined
    expect(await loadCareer(await openFolder(host))).toMatchObject({
      career: JSON.parse(JSON.stringify(career)) as object,
    });
  });

  it("sends the rivals of the grid, without the player", async () => {
    const { race } = await racing();
    const { grid, contract, seriesId } = race.championship;
    const rivals = grid.filter((id) => id !== contract.liveryId);
    expect(rivals).toHaveLength(23);
    expect(settingsOf(launched[0]!)).toMatchObject({
      Car: CAR_OF.get(contract.liveryId),
      CarClass: seriesOf(seriesId).classId,
      CarLivery: contract.liveryId,
      Difficulty: 95,
      NumberOfOpponents: 23,
      OpponentCarLiveryFilter: rivals,
      PracticeSessionLength: 30,
      QualifyingSessionLength: 10,
      Race1SessionLength: 15,
      TrackLayout: race.round.layoutId,
    });
  });

  it("saves the damage read during the race", async () => {
    damages = [DAMAGE];
    const { host, race } = await racing();
    expect(reading).toEqual([race.round.layoutId]);
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
    expect((await roundOf(host, race)).damage).toEqual(DAMAGE);
    expect(reading).toEqual([]);
  });

  it("saves a result without damage when nothing was read", async () => {
    const { host, race } = await racing();
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
    const loaded = await loadCareer(await openFolder(host));
    if (loaded.kind !== "career") throw new Error(loaded.kind);
    const [round] = loaded.career.year.championships[0]!.rounds;
    expect(round).toMatchObject({ status: "done" });
    expect(round).not.toHaveProperty("damage");
  });

  it("forgets the damage of a cancelled race", async () => {
    damages = [DAMAGE, undefined];
    const { host, race } = await racing();
    await send(host, { type: "cancel-race" });
    expect(reading).toEqual([]);
    await send(host, { type: "race" });
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
    expect((await roundOf(host, race)).damage).toBeUndefined();
  });

  it("keeps the damage of a doubtful result while it waits", async () => {
    damages = [DAMAGE];
    const { host, race } = await racing();
    await writeResult("Race1.txt", win(race, rivalOf(race)));
    await vi.waitFor(async () =>
      expect((await ready(host)).doubtfulResult).toBeDefined(),
    );
    // The player has not seen the question yet, and crashes in another race
    found = { ...DAMAGE, hits: 9 };
    await send(host, { type: "resolve-doubtful-result", accept: true });
    expect((await roundOf(host, race)).damage).toEqual(DAMAGE);
  });

  it("finds a result written while the app was closed", async () => {
    const { host, race } = await racing();
    host.close();
    await writeResult("Race1.txt", win(race));
    const next = createHost();
    expect(await ready(next)).toMatchObject({ launch: "guided" });
    await becomes(next, race, "done");
  });

  it("lets a false start be raced again", async () => {
    const { host, race } = await racing();
    const left = { laps: 0, raceTimeMs: undefined };
    await writeResult(
      "Race1.txt",
      win(
        race,
        undefined,
        Object.fromEntries(race.championship.grid.map((id) => [id, left])),
      ),
    );
    await becomes(host, race, "scheduled");
    expect(notified).toEqual([expect.stringContaining("before the first lap")]);
  });

  it("lets a false start of a timed race be raced again", async () => {
    const { host, race } = await racing();
    // Recorded on 26 December 2026: the others have times the game made up
    await writeResult(
      "Race1.txt",
      win(race, undefined, {
        [race.championship.contract.liveryId]: {
          laps: 0,
          raceTimeMs: undefined,
        },
      }),
    );
    await becomes(host, race, "scheduled");
  });

  it("imports the result written over the file made at the start", async () => {
    const { host, race } = await racing();
    await writeResult("Race1.txt", {
      layoutId: race.round.layoutId,
      entries: [],
    });
    // Long enough to be read and refused
    await new Promise((resolve) => setTimeout(resolve, 200));
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
  });

  it("asks about a doubtful result and keeps waiting when refused", async () => {
    const { host, race } = await racing();
    await writeResult("Race1.txt", win(race, rivalOf(race)));
    const asked = () =>
      vi.waitFor(async () =>
        expect((await ready(host)).doubtfulResult?.differences).toEqual([
          "livery",
        ]),
      );
    await asked();
    expect(
      await host.handle({
        type: "resolve-doubtful-result",
        accept: "false",
      } as unknown as AppCommand),
    ).toMatchObject({ ok: false });
    expect((await ready(host)).doubtfulResult).toBeDefined();
    await send(host, { type: "resolve-doubtful-result", accept: false });
    expect((await ready(host)).doubtfulResult).toBeUndefined();
    expect((await roundOf(host, race)).status).toBe("awaiting-result");

    await writeResult("2_Race1.txt", win(race, rivalOf(race)));
    await asked();
    await send(host, { type: "resolve-doubtful-result", accept: true });
    expect((await roundOf(host, race)).status).toBe("done");
  });

  it("ignores an unrelated race", async () => {
    const { host, race } = await racing();
    const online = win(race);
    online.entries[1]!.userId = 43;
    await writeResult("1_Race1.txt", online);
    await writeResult("2_Race1.txt", win(race));
    await becomes(host, race, "done");
    expect(notified).toHaveLength(1);
    expect(
      states.some((state) => "doubtfulResult" in state && state.doubtfulResult),
    ).toBe(false);
  });

  it("imports a file chosen by the player", async () => {
    const file = path.join(root, "chosen.txt");
    const { host, race } = await racing({ chosenResult: file });
    await writeFile(file, "not a result");
    expect(await host.handle({ type: "import-result-file" })).toMatchObject({
      ok: false,
    });
    await writeFile(file, resultFileText(win(race)));
    await send(host, { type: "import-result-file" });
    expect((await roundOf(host, race)).status).toBe("done");
  });

  it("cancels a race", async () => {
    const { host, race } = await racing();
    await send(host, { type: "cancel-race" });
    expect((await roundOf(host, race)).status).toBe("scheduled");
    expect((await ready(host)).launch).toBeUndefined();
    expect((await ready(host)).checklist).toBeUndefined();
  });

  it("sends only the last race when the first was cancelled before the menu opened", async () => {
    const host = await signed({ championships: 2 });
    const first = await nextOf(host);
    const { promise, resolve } = Promise.withResolvers<void>();
    menuOpens = promise;
    const cancelled = host.handle({ type: "race" });
    await becomes(host, first, "awaiting-result");
    await send(host, { type: "cancel-race" });
    const { seriesId } = first.championship;
    await send(host, { type: "withdraw", seriesId });
    const second = await nextOf(host);
    const wanted = host.handle({ type: "race" });
    await becomes(host, second, "awaiting-result");
    expect((await ready(host)).launch).toBeUndefined();

    resolve();
    expect(await Promise.all([cancelled, wanted])).toEqual([
      { ok: true },
      { ok: true },
    ]);
    expect(launched.map((each) => settingsOf(each).CarClass)).toEqual([
      seriesOf(second.championship.seriesId).classId,
    ]);
    expect((await ready(host)).launch).toBe("automatic");
  });

  it("refuses illegal and unknown commands", async () => {
    const { host } = await racing();
    for (const command of [
      { type: "race" },
      { type: "start-next-year" },
      { type: "withdraw", seriesId: "clio-cup" },
      { type: "format-disk" },
      { ...newCareer, ownedTrackIds: [100] },
      // Not a car of level 1
      { ...newCareer, ownedCarIds: [4000] },
      { ...newCareer, driverName: " " },
    ] as AppCommand[])
      expect(await host.handle(command)).toMatchObject({ ok: false });
    expect(launched).toHaveLength(1);
  });

  it("has no race to launch or to cancel in winter", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    for (const type of ["race", "cancel-race"] as const)
      expect(await host.handle({ type })).toMatchObject({ ok: false });
    expect(launched).toEqual([]);
  });

  it("refuses car and track lists that are not lists of ids", async () => {
    const host = await signed();
    const { career } = await ready(host);
    for (const type of ["create-career", "change-ownership"])
      for (const key of ["ownedCarIds", "ownedTrackIds"])
        for (const list of [undefined, null, "100", { length: 1 }, [1.5]]) {
          const command = { ...newCareer, type, [key]: list };
          expect(await host.handle(command as AppCommand)).toMatchObject({
            ok: false,
          });
        }
    // One bad id among good ones
    const ownedCarIds = [...newCareer.ownedCarIds, "7"];
    expect(
      await host.handle({ ...newCareer, ownedCarIds } as AppCommand),
    ).toMatchObject({ ok: false });
    expect((await ready(host)).career).toEqual(career);
  });

  /** A career in its first year, as if the repairs had cost this much. */
  const inDebt = async (changes: Partial<Career>) => {
    const host = await signed();
    const { career } = await ready(host);
    await saveCareer(await openFolder(host), { ...career, ...changes });
    const again = createHost();
    return { host: again, careerId: (await ready(again)).careerId };
  };

  it("takes a loan before the next race", async () => {
    const { host } = await inDebt({ balance: -3000 });
    expect(await host.handle({ type: "race" })).toMatchObject({ ok: false });
    await send(host, { type: "take-loan", amount: 10_000 });
    expect((await ready(host)).career).toMatchObject({
      balance: 7000,
      loan: { amount: 10_000, rate: 0.1, races: 16, paid: 0 },
    });
    await send(host, { type: "race" });
  });

  it("pays off a loan", async () => {
    const loan = { amount: 10_000, rate: 0.1, races: 16, paid: 8 };
    const { host } = await inDebt({ balance: 5001, loan });
    await send(host, { type: "repay-loan" });
    const { career } = await ready(host);
    expect(career.balance).toBe(1);
    expect(career.loan).toBeUndefined();
  });

  it("closes a bankrupt career, and lets another one start", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { host } = await inDebt({ balance: -20_001 });
    const { ownedCarIds, ownedTrackIds } = newCareer;
    expect(
      await host.handle({
        type: "change-ownership",
        ownedCarIds,
        ownedTrackIds,
      }),
    ).toEqual({
      ok: false,
      message: "The driver is bankrupt: this career is over.",
    });
    // Nothing is asked of a career that is over, whatever the game has lost
    await installGame(
      gameWithout({ tracks: newCareer.ownedTrackIds.slice(1) }),
    );
    await send(host, { type: "search-again" });
    expect((await ready(host)).needsOwnership).toBeUndefined();
    await installGame();
    await send(host, { type: "search-again" });
    await send(host, { ...newCareer, driverName: "Bo" });
    expect(
      (await host.getState()).careers.map((entry) =>
        "problem" in entry ? undefined : [entry.driverName, entry.isBankrupt],
      ),
    ).toEqual([
      [newCareer.driverName, true],
      ["Bo", undefined],
    ]);
  });

  it("refuses seats and series of the wrong type", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    for (const command of [
      { type: "sign-contracts" },
      { type: "sign-contracts", seats: [null] },
      { type: "sign-contracts", seats: [{ seriesId: "clio-cup" }] },
      { type: "sign-contracts", seats: [{ seriesId: 1, liveryId: 1001 }] },
      ...[0, 2.5, "20"].map((raceMinutes) => ({
        type: "sign-contracts",
        seats: [{ seriesId: "clio-cup", liveryId: 1001, raceMinutes }],
      })),
      {
        type: "sign-contracts",
        seats: [{ seriesId: "clio-cup", liveryId: 1001, sponsor: "huge" }],
      },
      { type: "set-ai-level", seriesId: ["clio-cup"], level: 95 },
      { type: "withdraw", seriesId: null },
      { type: "take-loan", amount: "5000" },
      { type: "mark-read", messageId: 1 },
    ] as unknown as AppCommand[])
      expect(await host.handle(command)).toEqual({
        ok: false,
        message: "This version of the app cannot do that.",
      });
  });

  it("keeps the race format of a new career", async () => {
    await installGame();
    const host = createHost();
    await send(host, { ...newCareer, raceFormat: "short" });
    expect((await ready(host)).career).toMatchObject({
      raceFormat: "short",
      raceMinutes: 10,
    });
  });

  it("refuses a race format it does not know", async () => {
    await installGame();
    const host = createHost();
    const command = { ...newCareer, raceFormat: "huge" };
    expect(await host.handle(command as unknown as AppCommand)).toMatchObject({
      ok: false,
    });
  });

  it("races the minutes chosen when signing", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    const [offer] = (await ready(host)).career.year.offers;
    const seat = { ...seatIn(offer!), raceMinutes: 12 };
    await send(host, { type: "sign-contracts", seats: [seat] });
    await send(host, {
      type: "set-ai-level",
      seriesId: seat.seriesId,
      level: 95,
    });
    await send(host, { type: "race" });
    expect(settingsOf(launched[0]!)).toMatchObject({ Race1SessionLength: 12 });
  });

  it("marks all the messages as read", async () => {
    const { host, race } = await racing();
    await writeResult("1_Race1.txt", win(race));
    await becomes(host, race, "done");
    await send(host, { type: "mark-all-read" });
    const loaded = await loadCareer(await openFolder(host));
    // The welcome of the team and the comment of the race
    expect(loaded).toMatchObject({
      career: { messages: [{ read: true }, { read: true }] },
    });
  });

  it("changes cars and tracks, and says what is missing", async () => {
    const host = await signed();
    const change = (ownedCarIds: number[], ownedTrackIds: number[]) =>
      host.handle({ type: "change-ownership", ownedCarIds, ownedTrackIds });
    expect(await change([4000], [100, 101])).toEqual({
      ok: false,
      message: expect.stringContaining("level 1"),
    });
    expect(await change([CLIO_CAR], [100])).toEqual({
      ok: false,
      message: "A career needs 2 more track layouts.",
    });
    expect(await change([CLIO_CAR], [100, 101])).toEqual({ ok: true });
    expect((await ready(host)).career).toMatchObject({
      ownedCarIds: [CLIO_CAR],
      ownedTrackIds: [100, 101],
    });
  });

  it("uses the backup of a damaged save", async () => {
    const { host } = await racing();
    host.close();
    await writeFile(path.join(await openFolder(host), "career.json"), "{");
    expect(await ready(createHost())).toMatchObject({ fromBackup: true });
  });

  it.each([
    [4, "too-new"],
    [2, "too-old"],
  ])(
    "lists a save of version %i and leaves it as it is",
    async (schemaVersion, problem) => {
      await installGame();
      await mkdir(userData(), { recursive: true });
      const text = `{ "schemaVersion": ${schemaVersion} }`;
      await writeFile(path.join(userData(), "career.json"), text);
      const host = createHost();
      const state = await host.getState();
      expect(state).toMatchObject({
        status: "no-career",
        careers: [{ problem }],
      });
      const { id } = state.careers[0]!;
      expect(await host.handle({ type: "open-career", id })).toEqual({
        ok: false,
        message: "This career cannot be opened.",
      });

      await send(host, newCareer);
      expect((await ready(host)).careers).toMatchObject([
        { problem },
        { driverName: "Ada", isOpen: true },
      ]);
      expect(
        await readFile(path.join(careerFolder(id), "career.json"), "utf8"),
      ).toBe(text);
    },
  );

  it("keeps the career in memory until a save succeeds", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    // A folder where the temporary file goes makes the write fail
    const blocker = path.join(await openFolder(host), "career.tmp.json");
    await mkdir(blocker);
    const seats = (await ready(host)).career.year.offers
      .slice(0, 1)
      .map(seatIn);
    await send(host, { type: "sign-contracts", seats });
    expect((await ready(host)).saveError).toContain("could not be saved");
    // Reading the game again must not bring back the older save
    await send(host, { type: "search-again" });
    expect(await ready(host)).toMatchObject({
      career: { year: { phase: "racing" } },
      saveError: expect.stringContaining("could not be saved"),
    });

    await rm(blocker, { recursive: true });
    const { seriesId } = seats[0]!;
    await send(host, { type: "set-ai-level", seriesId, level: 95 });
    expect((await ready(host)).saveError).toBeUndefined();
  });
});

describe("app host: many careers", () => {
  /** Ada has signed, Bo has just started and is open. */
  const two = async () => {
    const host = await signed();
    const ada = (await ready(host)).careerId;
    await send(host, { ...newCareer, driverName: "Bo" });
    return { host, ada, bo: (await ready(host)).careerId };
  };
  const listed = async (host: AppHost) =>
    (await host.getState()).careers.map((entry) =>
      "problem" in entry ? entry.problem : (entry.name ?? entry.driverName),
    );

  it("opens each career where it was left, also after a restart", async () => {
    const { host, ada, bo } = await two();
    expect(await listed(host)).toEqual(["Ada", "Bo"]);
    expect((await ready(host)).career.year.phase).toBe("offers");

    await send(host, { type: "open-career", id: ada });
    expect(await ready(host)).toMatchObject({
      career: { driverName: "Ada", year: { phase: "racing" } },
      careers: [{ id: ada, isOpen: true }, { id: bo }],
    });
    expect((await ready(host)).careers[1]).not.toHaveProperty("isOpen");
    host.close();
    expect((await ready(createHost())).careerId).toBe(ada);
  });

  it("opens the save of the version with one career", async () => {
    const { host } = await two();
    const { career } = await ready(host);
    host.close();
    await rm(userData(), { recursive: true });
    await saveCareer(userData(), career);
    const next = createHost();
    expect((await ready(next)).career).toEqual(career);
    expect(await listed(next)).toEqual(["Bo"]);
  });

  it("keeps the race in progress: no other career until it is over", async () => {
    const { host, race } = await racing();
    const { careerId } = await ready(host);
    const refusal = {
      ok: false,
      message:
        "A race is waiting for its result. Finish it or cancel it before you change career.",
    };
    expect(await host.handle(newCareer)).toEqual(refusal);
    expect(await host.handle({ type: "open-career", id: careerId })).toEqual(
      refusal,
    );
    expect(await listed(host)).toEqual(["Ada"]);
    await writeResult("race.txt", win(race));
    await becomes(host, race, "done");
    await send(host, newCareer);
  });

  it("leaves a career only when its last change is saved", async () => {
    const { host, ada, bo } = await two();
    const blocker = path.join(careerFolder(bo), "career.tmp.json");
    await mkdir(blocker);
    await send(host, { type: "rename-career", id: bo, name: "GT" });
    expect((await ready(host)).saveError).toBeDefined();
    for (const command of [
      { type: "open-career", id: ada },
      newCareer,
    ] as const)
      expect(await host.handle(command)).toEqual({
        ok: false,
        message: expect.stringContaining("could not be saved"),
      });
    expect((await ready(host)).careerId).toBe(bo);

    await rm(blocker, { recursive: true });
    await send(host, { type: "open-career", id: ada });
    expect((await ready(host)).saveError).toBeUndefined();
    expect(await loadCareer(careerFolder(bo))).toMatchObject({
      career: { name: "GT" },
    });
  });

  it("opens a new career also when the settings cannot be written", async () => {
    const { host } = await two();
    // A folder where the temporary file goes makes the write fail
    await mkdir(path.join(userData(), "settings.json.tmp"));
    await send(host, { ...newCareer, driverName: "Cy" });
    expect(await listed(host)).toEqual(["Ada", "Bo", "Cy"]);
    expect((await ready(host)).career.driverName).toBe("Cy");
  });

  it("keeps in the file what a game update changed in a career", async () => {
    const { host, ada, bo } = await two();
    await send(host, { type: "open-career", id: ada });
    const { layoutId } = (await nextOf(host)).round;
    host.close();
    const gone = careerCatalog.tracks.find(({ layouts }) =>
      layouts.some(({ id }) => id === layoutId),
    )!.id;
    await installGame(gameWithout({ tracks: [gone] }));
    const next = createHost();
    const { career } = await ready(next);
    await send(next, { type: "open-career", id: bo });
    expect(await loadCareer(careerFolder(ada))).toMatchObject({ career });
  });

  it("opens the others when the last one is damaged", async () => {
    const { host, ada, bo } = await two();
    host.close();
    for (const file of ["career.json", "career.bak.json"])
      await writeFile(path.join(careerFolder(bo), file), "{");
    const next = createHost();
    expect((await next.getState()).status).toBe("no-career");
    expect(await listed(next)).toEqual(["Ada", "damaged"]);
    await send(next, { type: "delete-career", id: bo });
    await send(next, { type: "open-career", id: ada });
    expect(await listed(next)).toEqual(["Ada"]);
  });

  it("renames the open career and another one, not the driver", async () => {
    const { host, ada, bo } = await two();
    await send(host, { type: "rename-career", id: ada, name: "  Clio  " });
    await send(host, { type: "rename-career", id: bo, name: "x".repeat(40) });
    expect(await listed(host)).toEqual(["Clio", "x".repeat(40)]);
    expect((await ready(host)).career.driverName).toBe("Bo");
    await send(host, { type: "rename-career", id: bo, name: " " });
    host.close();
    const next = createHost();
    expect(await listed(next)).toEqual(["Clio", "Bo"]);

    for (const name of ["x".repeat(41), 5 as unknown as string])
      expect(
        (await next.handle({ type: "rename-career", id: ada, name })).ok,
      ).toBe(false);
    expect(await listed(next)).toEqual(["Clio", "Bo"]);
  });

  it("takes a career name apart from the driver's when it starts", async () => {
    const { host } = await two();
    await send(host, { ...newCareer, driverName: "Cy", name: "  Clio  " });
    await send(host, { ...newCareer, driverName: "Di", name: " " });
    expect(await listed(host)).toEqual(["Ada", "Bo", "Clio", "Di"]);

    for (const name of ["x".repeat(41), 5 as unknown as string])
      expect((await host.handle({ ...newCareer, name })).ok).toBe(false);
  });

  it("deletes a career that is not open", async () => {
    const { host, ada, bo } = await two();
    expect((await host.handle({ type: "delete-career", id: bo })).ok).toBe(
      false,
    );
    await send(host, { type: "delete-career", id: ada });
    expect(trashed).toEqual([careerFolder(ada)]);
    expect(await listed(host)).toEqual(["Bo"]);
  });

  it("refuses an id that is not in the list", async () => {
    const { host } = await two();
    for (const id of ["..", "", "../..", 5 as unknown as string])
      for (const command of [
        { type: "open-career", id },
        { type: "rename-career", id, name: "x" },
        { type: "delete-career", id },
      ] as const)
        expect((await host.handle(command)).ok).toBe(false);
    expect(trashed).toEqual([]);
    expect(await listed(host)).toEqual(["Ada", "Bo"]);
  });

  it("goes on in another installation with the exported careers", async () => {
    const { host, ada, bo } = await two();
    await send(host, { type: "open-career", id: ada });
    const { career } = await ready(host);
    expect(await host.handle({ type: "export-careers" })).toEqual({
      ok: true,
      message: "2 careers exported.",
    });
    // Already there: importing its own export adds nothing
    expect(await host.handle({ type: "import-careers" })).toEqual({
      ok: true,
      message: "0 careers added. 2 were already in the list.",
    });
    host.close();

    await rm(userData(), { recursive: true });
    const next = createHost();
    expect(await next.getState()).toMatchObject({
      status: "no-career",
      careers: [],
    });
    expect(await next.handle({ type: "import-careers" })).toEqual({
      ok: true,
      message: "2 careers added.",
    });
    expect((await next.getState()).status).toBe("no-career");
    await send(next, { type: "open-career", id: ada });
    expect((await ready(next)).career).toEqual(career);
    expect((await ready(next)).careers.map(({ id }) => id)).toEqual([ada, bo]);

    // One that has gone on is not replaced
    await send(next, { type: "rename-career", id: ada, name: "Later" });
    expect(await next.handle({ type: "import-careers" })).toEqual({
      ok: true,
      message: "1 career added. 1 was already in the list.",
    });
    expect((await listed(next)).sort()).toEqual(["Ada", "Bo", "Later"]);
  });

  it("exports what is not saved yet, and tells what it leaves out", async () => {
    const { host, ada, bo } = await two();
    for (const file of ["career.json", "career.bak.json"])
      await writeFile(path.join(careerFolder(ada), file), "{");
    await mkdir(path.join(careerFolder(bo), "career.tmp.json"));
    await send(host, { type: "rename-career", id: bo, name: "Unsaved" });
    expect(await host.handle({ type: "export-careers" })).toEqual({
      ok: true,
      message: "1 career exported. 1 cannot be read and was left out.",
    });
    expect(await readFile(exportFile(), "utf8")).toContain("Unsaved");
  });

  it("adds nothing from a file that is not an export", async () => {
    const { host } = await two();
    await writeFile(exportFile(), "{}");
    expect(await host.handle({ type: "import-careers" })).toEqual({
      ok: false,
      message: expect.stringContaining("Nothing was added"),
    });
    expect(await listed(host)).toEqual(["Ada", "Bo"]);
  });
});

describe("app host: many championships", () => {
  it("gives the result to the championship that is racing", async () => {
    const host = await signed({ championships: 2 });
    const first = await winNext(host, "1_Race1.txt");
    const second = await winNext(host, "2_Race1.txt");
    expect(second.championship.seriesId).not.toBe(first.championship.seriesId);
    expect(second.index).toBe(0);
    const { championships } = (await ready(host)).career.year;
    for (const { seriesId, contract, rounds } of championships) {
      expect(rounds.map(({ status }) => status)).toEqual([
        "done",
        ...Array<string>(7).fill("scheduled"),
      ]);
      const { classId } = seriesOf(seriesId);
      expect(launched.map((each) => settingsOf(each).CarClass)).toContain(
        classId,
      );
      expect(rounds[0]!.report!.entries[0]!.liveryId).toBe(contract.liveryId);
    }
    const { name } = seriesOf(second.championship.seriesId);
    expect(notified[1]).toContain(`: ${name}, round 1`);
  });

  it("finds the result of the second championship after a restart", async () => {
    const host = await signed({ championships: 2 });
    const first = await winNext(host, "1_Race1.txt");
    await send(host, { type: "race" });
    const race = await nextOf(host);
    expect(race.championship.seriesId).not.toBe(first.championship.seriesId);
    host.close();
    await writeResult("2_Race1.txt", win(race));
    await becomes(createHost(), race, "done");
  });

  it("withdraws from one championship and goes on with the other", async () => {
    const host = await signed({ championships: 2 });
    const { championship } = await nextOf(host);
    const { seriesId } = championship;
    await send(host, { type: "withdraw", seriesId });
    expect((await nextOf(host)).championship.seriesId).not.toBe(seriesId);
  });

  /** aiadaptation.xml with the player's best lap in each class. Level 90 laps in 100, level 100 in 90. */
  const writeSamples = (playerTimes: Record<string, number>) => {
    const samples = Object.entries(playerTimes).map(
      ([seriesId, playerTime]) => `
      <layoutId type="int32">999</layoutId>
      <value>
        <carClassId type="int32">${seriesOf(seriesId).classId}</carClassId>
        <sampledData>
          <playerBestLapTimes><lapTime type="float32">${playerTime}</lapTime></playerBestLapTimes>
          <aiSkillVsLapTimes>
            <aiSkill type="uint32">90</aiSkill>
            <aiData><averagedLapTime type="float32">100</averagedLapTime></aiData>
            <aiSkill type="uint32">100</aiSkill>
            <aiData><averagedLapTime type="float32">90</averagedLapTime></aiData>
          </aiSkillVsLapTimes>
        </sampledData>
      </value>`,
    );
    return writeFile(
      path.join(root, "aiadaptation.xml"),
      `<AiAdaptation><aiAdaptationData>${samples.join("")}</aiAdaptationData></AiAdaptation>`,
    );
  };

  it("suggests a level for each championship, from its class", async () => {
    const [first, second] = (
      await signed({ championships: 2 }).then(ready)
    ).career.year.championships.map(({ seriesId }) => seriesId);
    await writeSamples({ [first!]: 98, [second!]: 93 });
    const { suggestedAiLevels } = await ready(createHost());
    expect(suggestedAiLevels).toEqual({
      [first!]: { level: 92, source: "class", samples: 1 },
      [second!]: { level: 97, source: "class", samples: 1 },
    });
  });

  it.each([
    ["the laps driven since the app started", 93, 97],
    ["the laps it knew when the file cannot be read", undefined, 92],
  ])(
    "suggests a level at the signature from %s",
    async (_case, time, level) => {
      await installGame();
      await writeSamples({ "clio-cup": 98 });
      const host = createHost();
      await send(host, { ...newCareer, ownedCarIds: [CLIO_CAR] });
      if (time) await writeSamples({ "clio-cup": time });
      else await rm(path.join(root, "aiadaptation.xml"));
      const [offer] = (await ready(host)).career.year.offers;
      await send(host, { type: "sign-contracts", seats: [seatIn(offer!)] });
      expect((await ready(host)).suggestedAiLevels).toMatchObject({
        "clio-cup": { level },
      });
    },
  );
});

describe("app host: after a game update", () => {
  const update = async (
    host: AppHost,
    gone: Parameters<typeof gameWithout>[0],
  ) => {
    await installGame(gameWithout(gone));
    await send(host, { type: "search-again" });
  };
  const layoutsOf = (trackId: number) =>
    careerCatalog.tracks
      .find(({ id }) => id === trackId)!
      .layouts.map(({ id }) => id);
  const trackOf = (layoutId: number) =>
    careerCatalog.tracks.find(({ id }) => layoutsOf(id).includes(layoutId))!.id;
  const layoutsToRace = async (host: AppHost) =>
    (await ready(host)).career.year.championships.flatMap(({ rounds }) =>
      rounds.map(({ layoutId }) => layoutId),
    );

  it("races without a rival that left the game, and accepts the result", async () => {
    const host = await signed();
    const { championship } = await nextOf(host);
    const gone = championship.grid.find(
      (id) => id !== championship.contract.liveryId,
    )!;
    await update(host, { liveries: [gone] });
    await send(host, { type: "race" });
    const race = await nextOf(host);
    const { OpponentCarLiveryFilter: rivals, NumberOfOpponents } = settingsOf(
      launched[0]!,
    );
    expect(NumberOfOpponents).toBe(22);
    expect(rivals).not.toContain(gone);

    const report = win(race);
    report.entries = report.entries.filter(({ liveryId }) => liveryId !== gone);
    expect(report.entries).toHaveLength(23);
    await writeResult("Race1.txt", report);
    await becomes(host, race, "done");
  });

  it("accepts a race launched before one of its rivals left the game", async () => {
    const { host, race } = await racing();
    await update(host, { liveries: [rivalOf(race)] });
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
  });

  it("races in a series that has become too small for new offers", async () => {
    const clio = careerCatalog.series[0]!.seats.map(({ liveryId }) => liveryId);
    const others = clio.slice(16);
    const host = await signed({
      game: gameWithout({ liveries: others }),
      career: { ownedCarIds: [CLIO_CAR] },
    });
    const next = await nextOf(host);
    expect(next.championship.grid).toHaveLength(16);
    const gone = rivalOf(next);
    await update(host, { liveries: [...others, gone] });
    expect((await host.getCatalog())!.series.map(({ id }) => id)).not.toContain(
      "clio-cup",
    );

    await send(host, { type: "race" });
    const { liveryId } = next.championship.contract;
    expect(settingsOf(launched[0]!)).toMatchObject({
      Car: CLIO_CAR,
      NumberOfOpponents: 14,
      OpponentCarLiveryFilter: next.championship.grid.filter(
        (id) => id !== liveryId && id !== gone,
      ),
    });
    expect((await ready(host)).checklist).toEqual({
      opponents: 14,
      carName: `Car ${CLIO_CAR}`,
      number: `#${liveryId}`,
    });
    const race = await nextOf(host);
    const report = win(race);
    report.entries = report.entries.filter((entry) => entry.liveryId !== gone);
    await writeResult("Race1.txt", report);
    await becomes(host, race, "done");
  });

  it("does not race when no rival is left", async () => {
    const host = await signed();
    const { championship } = await winNext(host, "1_Race1.txt");
    await update(host, { liveries: championship.grid });
    expect(await host.handle({ type: "race" })).toEqual({
      ok: false,
      message: expect.stringContaining("Withdraw"),
    });
    expect(launched).toHaveLength(1);
  });

  it("does not race on a layout that left the game", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const host = await signed({ career: { ownedTrackIds: [100, 101] } });
    const track = trackOf((await nextOf(host)).round.layoutId);
    await update(host, { tracks: [track] });
    expect(await host.handle({ type: "race" })).toEqual({
      ok: false,
      message: expect.stringContaining("Update your cars and tracks"),
    });
    expect(launched).toEqual([]);
    expect((await nextOf(host)).round.status).toBe("scheduled");
    expect(warn).toHaveBeenCalledWith(
      "Career not adapted to the game:",
      expect.stringContaining("not enough layouts"),
    );
  });

  it("does not race with a livery that left the game before the first result", async () => {
    const host = await signed();
    const { championship } = await nextOf(host);
    await update(host, { liveries: [championship.contract.liveryId] });
    expect(await host.handle({ type: "race" })).toEqual({
      ok: false,
      message: expect.stringContaining("Withdraw"),
    });
    expect(launched).toEqual([]);
    expect((await nextOf(host)).round.status).toBe("scheduled");
  });

  it("goes on with the car of the last result when the livery left the game", async () => {
    const host = await signed();
    const { championship } = await winNext(host, "1_Race1.txt");
    const { liveryId } = championship.contract;
    await update(host, { liveries: [liveryId] });
    await send(host, { type: "race" });
    // Nothing knows its name and number any more
    expect((await ready(host)).checklist).toEqual({ opponents: 23 });
    expect(settingsOf(launched[1]!)).toMatchObject({
      Car: CAR_OF.get(liveryId),
      CarLivery: liveryId,
      NumberOfOpponents: 23,
    });
  });

  it("imports the race in progress when the livery leaves the game", async () => {
    const { host, race } = await racing();
    await update(host, { liveries: [race.championship.contract.liveryId] });
    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
  });

  it("moves the races of a track that left the game", async () => {
    const host = await signed();
    const track = trackOf((await nextOf(host)).round.layoutId);
    await update(host, { tracks: [track] });
    const layouts = await layoutsToRace(host);
    expect(layouts).toHaveLength(8);
    for (const layoutId of layoutsOf(track))
      expect(layouts).not.toContain(layoutId);
    const { career, needsOwnership } = await ready(host);
    expect(career.ownedTrackIds).toEqual(newCareer.ownedTrackIds);
    expect(needsOwnership).toBeUndefined();
  });

  it("moves the calendars of the offers too", async () => {
    await installGame();
    const host = createHost();
    await send(host, newCareer);
    const layoutsOnOffer = async () =>
      (await ready(host)).career.year.offers.flatMap(({ rounds }) =>
        rounds.map(({ layoutId }) => layoutId),
      );
    const [lost] = await layoutsOnOffer();
    await update(host, { tracks: [trackOf(lost!)] });
    expect(await layoutsOnOffer()).not.toContain(lost);
  });

  it("leaves a race in progress alone, and moves the others after its result", async () => {
    // Fewer tracks than rounds: the first one comes back later in the year
    const { host, race } = await racing({
      career: { ownedTrackIds: [100, 101, 102] },
    });
    const { layoutId } = race.round;
    const before = await layoutsToRace(host);
    const lost = layoutsOf(trackOf(layoutId));
    expect(before.slice(1).some((id) => lost.includes(id))).toBe(true);

    await update(host, { tracks: [trackOf(layoutId)] });
    expect(await layoutsToRace(host)).toEqual(before);
    expect((await ready(host)).needsOwnership).toBeUndefined();

    await writeResult("Race1.txt", win(race));
    await becomes(host, race, "done");
    const after = await layoutsToRace(host);
    expect(after[0]).toBe(layoutId);
    expect(after.slice(1).some((id) => lost.includes(id))).toBe(false);
  });

  it("asks for other tracks when too few are left", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const host = await signed({ career: { ownedTrackIds: [100, 101] } });
    const { career } = await ready(host);
    await update(host, { tracks: [101] });
    expect(await ready(host)).toMatchObject({ career, needsOwnership: true });
    // Asked again after any other change, and never saved
    const { seriesId } = career.year.championships[0]!;
    await send(host, { type: "set-ai-level", seriesId, level: 96 });
    expect((await ready(host)).needsOwnership).toBe(true);
    expect(
      await readFile(path.join(await openFolder(host), "career.json"), "utf8"),
    ).not.toContain("needsOwnership");

    await send(host, {
      type: "change-ownership",
      ownedCarIds: newCareer.ownedCarIds,
      ownedTrackIds: [100, 102],
    });
    expect((await ready(host)).needsOwnership).toBeUndefined();
  });

  it("starts a new year only with enough tracks", async () => {
    const host = await signed({ career: { ownedTrackIds: [100, 101] } });
    const { seriesId } = (await nextOf(host)).championship;
    // The only championship: the year is over
    await send(host, { type: "withdraw", seriesId });
    await update(host, { tracks: [101] });
    expect(await host.handle({ type: "start-next-year" })).toEqual({
      ok: false,
      message: "A career needs 2 more track layouts.",
    });
    await update(host, {});
    await send(host, { type: "start-next-year" });
    expect((await ready(host)).career.year).toMatchObject({
      number: 2027,
      phase: "offers",
    });
  });

  it("draws a winter again when its only seats left the game", async () => {
    await installGame();
    const host = createHost();
    await send(host, { ...newCareer, ownedCarIds: [CLIO_CAR] });
    const offers = (await ready(host)).career.year.offers.map(seatIn);
    await update(host, { liveries: offers.map(({ liveryId }) => liveryId) });
    const state = await ready(host);
    expect(state.needsOwnership).toBeUndefined();
    expect(state.career.year.offers).not.toHaveLength(0);
    for (const { liveryId } of offers)
      expect(state.career.year.offers.map(seatIn)).not.toContainEqual(
        expect.objectContaining({ liveryId }),
      );
  });

  it("asks for other cars when no seat can be offered", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await installGame();
    const host = createHost();
    await send(host, { ...newCareer, ownedCarIds: [CLIO_CAR] });
    const { career } = await ready(host);
    const liveries = SEATS.filter(({ carId }) => carId === CLIO_CAR);
    await update(host, { liveries: liveries.map(({ liveryId }) => liveryId) });
    expect(await ready(host)).toMatchObject({ career, needsOwnership: true });
  });
});

describe("app host: a new version of the app", () => {
  const updates = () => states.map(({ update }) => update);

  it("offers it, and downloads it only when the player asks", async () => {
    const host = createHost();
    expect((await host.getState()).update).toBeUndefined();
    let finish = () => {};
    installUpdate = async (onProgress) => {
      onProgress(40);
      await new Promise<void>((resolve) => (finish = resolve));
    };
    await host.offerUpdate("9.9.9");
    // A window that opens later finds it in the state
    expect((await host.getState()).update).toEqual({ version: "9.9.9" });

    const installed = host.handle({ type: "install-update" });
    await vi.waitFor(() =>
      expect(updates()).toEqual([
        { version: "9.9.9" },
        { version: "9.9.9", percent: 0 },
        { version: "9.9.9", percent: 40 },
      ]),
    );
    expect(await host.handle({ type: "install-update" })).toMatchObject({
      ok: false,
    });
    finish();
    expect(await installed).toEqual({ ok: true });
  });

  it("offers it again when the download fails", async () => {
    const host = createHost();
    installUpdate = async () => {
      throw new Error("no network");
    };
    expect(await host.handle({ type: "install-update" })).toMatchObject({
      ok: false,
    });
    await host.offerUpdate("9.9.9");
    expect(await host.handle({ type: "install-update" })).toEqual({
      ok: false,
      message: "The update could not be installed: no network",
    });
    expect((await host.getState()).update).toEqual({ version: "9.9.9" });
  });
});

describe("the import of owned content", () => {
  /** The list of one car and one track, as the menu gives it. */
  const pictures = (seat = SEATS[0]!): ImportOutcome => ({
    cars: {
      declared: 1,
      pictures: [`local://images/1/carlivery_image_${seat.liveryId}.webp`],
    },
    tracks: { declared: 1, pictures: [] },
  });

  /** An answer that the test gives when it wants. */
  const later = () => {
    let answer!: (outcome: ImportOutcome) => void;
    let isWanted!: () => boolean;
    const read = (wanted: () => boolean) =>
      new Promise<ImportOutcome>((resolve) => {
        isWanted = wanted;
        answer = resolve;
      });
    return {
      read,
      answer: (outcome: ImportOutcome) => answer(outcome),
      isWanted: () => isWanted(),
    };
  };

  const imported = async (host: AppHost) => (await host.getState()).ownedImport;

  const withGame = async () => {
    await installGame();
    const host = createHost();
    await host.getState();
    return host;
  };

  it("publishes what was imported", async () => {
    const host = await withGame();
    readOwned = async () => pictures();
    await send(host, { type: "import-owned" });
    expect(await imported(host)).toEqual({
      status: "done",
      ownedCarIds: [SEATS[0]!.carId],
      ownedTrackIds: [],
      cars: { read: 1, declared: 1 },
      tracks: { read: 0, declared: 1 },
    });
  });

  it("publishes why the import failed, also when the reading throws", async () => {
    const host = await withGame();
    await send(host, { type: "import-owned" });
    expect(await imported(host)).toEqual({
      status: "failed",
      reason: "no-menu",
    });
    readOwned = async () => {
      throw new Error("boom");
    };
    await send(host, { type: "import-owned" });
    expect(await imported(host)).toEqual({
      status: "failed",
      reason: "unreadable",
    });
  });

  it("drops a cancelled import", async () => {
    const host = await withGame();
    const slow = later();
    readOwned = slow.read;
    const sent = host.handle({ type: "import-owned" });
    await vi.waitFor(() => expect(slow.isWanted()).toBe(true));
    expect(await imported(host)).toEqual({ status: "running" });
    await send(host, { type: "cancel-import" });
    expect(slow.isWanted()).toBe(false);
    slow.answer(pictures());
    await sent;
    expect(await imported(host)).toBeUndefined();
  });

  it("keeps only the newest import, and reads one at a time", async () => {
    const host = await withGame();
    const first = later();
    const second = later();
    const reads = [first, second];
    let started = 0;
    readOwned = (isWanted) => reads[started++]!.read(isWanted);
    const sentFirst = host.handle({ type: "import-owned" });
    await vi.waitFor(() => expect(started).toBe(1));
    await send(host, { type: "cancel-import" });
    const sentSecond = host.handle({ type: "import-owned" });
    await imported(host);
    expect(started).toBe(1);
    first.answer(pictures(SEATS.at(-1)!));
    await vi.waitFor(() => expect(started).toBe(2));
    second.answer(pictures());
    await Promise.all([sentFirst, sentSecond]);
    expect(await imported(host)).toMatchObject({
      ownedCarIds: [SEATS[0]!.carId],
    });
  });

  it("does not import while a race is waiting", async () => {
    const { host } = await racing();
    expect(await host.handle({ type: "import-owned" })).toMatchObject({
      ok: false,
    });
  });

  it("does not race while importing", async () => {
    const host = await signed();
    const slow = later();
    readOwned = slow.read;
    const sent = host.handle({ type: "import-owned" });
    await vi.waitFor(() => expect(slow.isWanted()).toBe(true));
    expect(await host.handle({ type: "race" })).toMatchObject({ ok: false });
    slow.answer(pictures());
    await sent;
    expect(launched).toEqual([]);
  });

  it("races only when a cancelled import has left the menu", async () => {
    const host = await signed();
    const slow = later();
    readOwned = slow.read;
    const sentImport = host.handle({ type: "import-owned" });
    await vi.waitFor(() => expect(slow.isWanted()).toBe(true));
    await send(host, { type: "cancel-import" });
    const sentRace = host.handle({ type: "race" });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(launched).toEqual([]);
    slow.answer({ failure: "unreadable" });
    await Promise.all([sentImport, sentRace]);
    expect(launched).toHaveLength(1);
  });

  it("forgets the import once the career exists", async () => {
    const host = await withGame();
    readOwned = async () => pictures();
    await send(host, { type: "import-owned" });
    await send(host, newCareer);
    expect(await imported(host)).toBeUndefined();
  });
});
