import { readFile } from "node:fs/promises";
import path from "node:path";
import { readAiSamples, suggestAiLevel, type AiSample } from "../core/aiLevel";
import { bankStatusOf } from "../core/bank";
import { applyCareerEvent, startCareer } from "../core/careerEngine";
import type { Career, CareerEvent, Championship } from "../core/careerYear";
import {
  readCareerCatalog,
  readInstalledCars,
  type CareerCatalog,
  type InstalledCar,
} from "../core/catalog";
import { debriefsOf, nextRaceOf, type RaceOfYear } from "../core/championship";
import type { Damage } from "../core/damage";
import { isSponsorGoal } from "../core/ladder";
import { matchResult } from "../core/matchResult";
import { ownedFrom } from "../core/ownedContent";
import { isCarOwned, type Owned } from "../core/ownership";
import { parseRaceReport, type RaceReport } from "../core/raceReport";
import { raceAddress } from "../core/raceSetup";
import {
  SERIES,
  hasStandingStart,
  seriesOf,
  SESSIONS,
  isRaceMinutes,
  RACE_FORMATS,
  raceMinutesOf,
  scaledMinutes,
} from "../core/series";
import {
  createI18n,
  isLanguage,
  resolveSystemLanguage,
  type Language,
} from "../shared/i18n";
import { missingTexts, positionText, signed } from "../shared/texts";
import {
  MAX_CAREER_NAME,
  type AppBridge,
  type AppCommand,
  type AppState,
  type CareerEntry,
  type CareerState,
  type CommandResult,
  type ReadyState,
} from "../shared/contracts";
import type { DamageReader } from "./damageReader";
import { findGame, readGameData } from "./gameFiles";
import type { CloseChoice } from "./closeGuard";
import type { ImportOutcome } from "./ownedImporter";
import { createResultWatcher, type ResultWatcher } from "./resultWatcher";
import { loadSettings, updateSettings } from "./settings";
import {
  adoptOldSave,
  createCareer,
  listCareers,
  loadCareer,
  parseExport,
  saveCareer,
  writeExport,
} from "./careerFile";

type HostOptions = {
  /** Holds settings.json and the folder of the careers. */
  userDataFolder: string;
  resultsFolder: string;
  aiAdaptationFile: string;
  findSteamFolders: () => Promise<string[]>;
  /** The languages of the system, the preferred one first. */
  preferredLanguages: readonly string[];
  /** Asks the player for a folder. Undefined when they cancel. */
  chooseFolder: (title: string) => Promise<string | undefined>;
  /** Asks the player for a result file. Undefined when they cancel. */
  chooseResultFile: (
    title: string,
    filterName: string,
  ) => Promise<string | undefined>;
  /** Asks the player for a file of exported careers. Undefined when they cancel. */
  chooseCareersFile: (
    title: string,
    filterName: string,
  ) => Promise<string | undefined>;
  /** Asks the player where to write the exported careers. Undefined when they cancel. */
  chooseExportFile: (
    title: string,
    filterName: string,
  ) => Promise<string | undefined>;
  /** Moves a folder where the player can still find it. */
  trashFolder: (folder: string) => Promise<void>;
  /** Asks `isWanted` just before it sends the race: the player can cancel while the menu opens. */
  launch: (
    address: string,
    isWanted: () => boolean,
  ) => Promise<"automatic" | "guided">;
  /** Reads the damage of the player's car in a race on this layout. */
  createDamageReader: (layoutId: number) => DamageReader;
  /** Downloads the new version and starts its setup, which closes the app. */
  installUpdate: (onProgress: (percent: number) => void) => Promise<void>;
  /** Reads the lists of what the player owns from the game's menu. */
  readOwnedPictures: (isWanted: () => boolean) => Promise<ImportOutcome>;
  notify: (title: string, body: string) => void;
  onState: (state: AppState) => void;
  now: () => number;
  newSeed: () => string;
  watchIntervalMs?: number;
};

export type AppHost = {
  getState: () => Promise<AppState>;
  handle: (command: AppCommand) => Promise<CommandResult>;
  getCatalog: AppBridge["getCatalog"];
  /** Tells the player that there is a new version of the app. */
  offerUpdate: (version: string) => Promise<void>;
  /** Stops watching the results folder and the car. */
  close: () => void;
  /** The question asked when the window closes with RaceRoom open, in the player's language. */
  closeTexts: () => Record<"message" | CloseChoice, string>;
};

const OK: CommandResult = { ok: true };
const fail = (message: string): CommandResult => ({ ok: false, message });

const isIdList = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every(Number.isInteger);

/** What a career keeps for championships signed without a length. */
const BASE_RACE_MINUTES = 20;

const isSeatList = (
  value: unknown,
): value is Extract<AppCommand, { type: "sign-contracts" }>["seats"] =>
  Array.isArray(value) &&
  value.every(
    (
      seat: {
        seriesId?: unknown;
        liveryId?: unknown;
        raceMinutes?: unknown;
        sponsor?: unknown;
      } | null,
    ) =>
      typeof seat?.seriesId === "string" &&
      Number.isInteger(seat.liveryId) &&
      (seat.raceMinutes === undefined || isRaceMinutes(seat.raceMinutes)) &&
      (seat.sponsor === undefined || isSponsorGoal(seat.sponsor)),
  );

const awaitingRace = ({ year }: Career): RaceOfYear | undefined => {
  const next = nextRaceOf(year);
  return next?.round.status === "awaiting-result" ? next : undefined;
};

const hasLayout = ({ tracks }: CareerCatalog, layoutId: number): boolean =>
  tracks.some(({ layouts }) => layouts.some(({ id }) => id === layoutId));

/** The installed game cannot give a race still to run, or in winter a seat without a price. */
const isOutOfStep = (career: Career, catalog: CareerCatalog): boolean => {
  const { phase, offers, championships } = career.year;
  // A career that is over has no race to run
  if (awaitingRace(career) || bankStatusOf(career) === "bankrupt") return false;
  const toRace =
    phase === "offers"
      ? offers.flatMap(({ rounds }) => rounds)
      : championships.flatMap(({ rounds }) =>
          rounds.filter(({ status }) => status === "scheduled"),
        );
  return (
    toRace.some(({ layoutId }) => !hasLayout(catalog, layoutId)) ||
    (phase === "offers" &&
      !offers.some(
        (offer) =>
          offer.contract.price === undefined &&
          isCarOwned(career, offer, catalog),
      ))
  );
};

/** Moves the lost races, or draws the winter again. Unchanged when too little is left for that. */
const adaptToGame = (career: Career, catalog: CareerCatalog): Career => {
  if (!isOutOfStep(career, catalog)) return career;
  const { ownedCarIds, ownedTrackIds } = career;
  try {
    return applyCareerEvent(
      career,
      { type: "ownership-changed", ownedCarIds, ownedTrackIds },
      catalog,
    );
  } catch (error) {
    console.warn("Career not adapted to the game:", (error as Error).message);
    return career;
  }
};

const rivalsOf = ({ contract, grid }: Championship): number[] =>
  grid.filter((id) => id !== contract.liveryId);

/** The player's car. When its livery left the game, only an earlier result knows it. */
const carOf = (
  { contract: { liveryId }, rounds }: Championship,
  installedCars: Map<number, InstalledCar>,
): number | undefined =>
  installedCars.get(liveryId)?.carId ??
  rounds
    .flatMap(({ report }) => report?.entries ?? [])
    .findLast((entry) => entry.liveryId === liveryId)?.carId;

const entryOf = (id: string, career: Career): CareerEntry => {
  const { name, driverName, createdAt, reputation, year } = career;
  return {
    id,
    name,
    driverName,
    createdAt,
    reputation,
    year: year.number,
    ...(bankStatusOf(career) === "bankrupt" && { isBankrupt: true }),
  };
};

/** Owns the state of the app. The window only shows it and sends commands. */
export const createAppHost = ({
  userDataFolder,
  resultsFolder,
  aiAdaptationFile,
  findSteamFolders,
  preferredLanguages,
  chooseFolder,
  chooseResultFile,
  chooseCareersFile,
  chooseExportFile,
  trashFolder,
  launch,
  createDamageReader,
  installUpdate,
  readOwnedPictures,
  notify,
  onState,
  now,
  newSeed,
  watchIntervalMs,
}: HostOptions): AppHost => {
  const settingsFile = path.join(userDataFolder, "settings.json");
  const careersFolder = path.join(userDataFolder, "careers");
  const folderOf = (id: string) => path.join(careersFolder, id);
  let state: CareerState;
  /** As they are in their files: `view` takes the open one from the state. */
  let careers: CareerEntry[] = [];
  let update: AppState["update"];
  let ownedImport: AppState["ownedImport"];
  const i18n = createI18n(resolveSystemLanguage(preferredLanguages));
  const { t } = i18n;
  /** The open career is taken as it is now: its last save may have failed. */
  const readCareers = async () =>
    (await listCareers(careersFolder)).map(({ id, saved }) =>
      state?.status === "ready" && state.careerId === id
        ? { id, career: state.career }
        : saved.kind === "career"
          ? { id, career: saved.career }
          : // The list leaves out the folders without a save
            { id, problem: saved.kind === "none" ? "damaged" : saved.kind },
    );
  const refreshCareers = async () => {
    careers = (await readCareers()).map(({ id, career, problem }) =>
      career ? entryOf(id, career) : { id, problem },
    );
  };
  /** The state as the window gets it. */
  const view = (): AppState => ({
    ...state,
    careers: careers.map((entry) =>
      state.status === "ready" && state.careerId === entry.id
        ? { ...entryOf(entry.id, state.career), isOpen: true }
        : entry,
    ),
    language: i18n.language as Language,
    update,
    ownedImport,
  });
  /** Of the game in `state`. Empty when there is none. */
  let catalog: CareerCatalog = { series: [], tracks: [] };
  /** The car of each livery of the game, also of the series that the catalog leaves out. */
  let installedCars = new Map<number, InstalledCar>();
  let catalogVersion = 0;
  let samples: AiSample[] = [];
  /** Missing before the player's first races against the AI. When it cannot be read, the last laps stay. */
  const readSamples = async () => {
    const read = readAiSamples(
      await readFile(aiAdaptationFile, "utf8").catch(() => ""),
    );
    if (read.length > 0) samples = read;
  };
  const installedRivalsOf = (championship: Championship): number[] =>
    rivalsOf(championship).filter((id) => installedCars.has(id));
  let watching:
    | { watcher: ResultWatcher; reader: DamageReader; sinceMs: number }
    | undefined;
  const stopWatching = () => {
    watching?.watcher.stop();
    watching?.reader.stop();
    watching = undefined;
  };

  /** The state of a career, with all that depends on it and on the game worked out again. */
  const readyWith = (
    base: Pick<ReadyState, "gameFolder" | "careerId"> & Partial<ReadyState>,
    changed: Career,
  ): ReadyState => {
    const career = adaptToGame(changed, catalog);
    const waiting = awaitingRace(career)?.championship;
    const car = waiting && installedCars.get(waiting.contract.liveryId);
    return {
      ...base,
      ...(waiting ? {} : { launch: undefined, doubtfulResult: undefined }),
      checklist: waiting && {
        opponents: installedRivalsOf(waiting).length,
        carName: car?.carName,
        number: car?.number,
      },
      status: "ready",
      catalogVersion,
      career,
      suggestedAiLevels: Object.fromEntries(
        career.year.championships.map(({ seriesId, rounds }) => [
          seriesId,
          suggestAiLevel(
            samples,
            seriesOf(seriesId).classId,
            rounds.map(({ layoutId }) => layoutId),
          ),
        ]),
      ),
      needsOwnership: isOutOfStep(career, catalog) || undefined,
    };
  };

  /** The state with that career open, or with none when it is not there or cannot be read. */
  const opened = async (
    gameFolder: string,
    careerId: string | undefined,
  ): Promise<CareerState> => {
    await refreshCareers();
    const id = careers.find((entry) => entry.id === careerId)?.id;
    const saved = id === undefined ? undefined : await loadCareer(folderOf(id));
    if (id === undefined || saved?.kind !== "career")
      return { status: "no-career", gameFolder, catalogVersion };
    const { career, fromBackup } = saved;
    return readyWith(
      { gameFolder, careerId: id, fromBackup, launch: "guided" },
      career,
    );
  };

  /** An open career is kept as it is: its last change may not be in the file. */
  const load = async (open?: ReadyState): Promise<CareerState> => {
    const { gameFolder, careerId } = await loadSettings(settingsFile);
    const { game, searched } = await findGame(
      await findSteamFolders(),
      gameFolder,
    );
    if (!game) return { status: "game-not-found", searched };

    catalog = readCareerCatalog(game.dataText, SERIES) ?? {
      series: [],
      tracks: [],
    };
    installedCars = readInstalledCars(game.dataText);
    catalogVersion++;
    if (catalog.series.length === 0)
      return { status: "game-outdated", gameFolder: game.folder };

    await readSamples();
    return open
      ? readyWith({ ...open, gameFolder: game.folder }, open.career)
      : opened(game.folder, careerId);
  };

  /** Watches the results folder and the car only while a round awaits its result. */
  const syncWatcher = () => {
    const round =
      state.status === "ready" ? awaitingRace(state.career)?.round : undefined;
    const sinceMs = round?.launchedAtMs;
    if (watching?.sinceMs === sinceMs) return;
    stopWatching();
    if (!round || sinceMs === undefined) return;

    const watcher = createResultWatcher({
      directory: resultsFolder,
      sinceMs,
      onFile: ({ fileName, content }) => {
        void serial(async () => {
          // A file of a race cancelled in the meantime
          if (watching?.watcher !== watcher) return;
          const result = await importResult(content);
          // The only trace of a refused file
          console.log(
            `Result file ${fileName}:`,
            result.ok ? "accepted" : result.message,
          );
        }).catch((error: unknown) => console.warn("Result import:", error));
      },
      onError: (error) => console.warn("Result watcher:", error.message),
    });
    console.log("Waiting for a result in", resultsFolder);
    const reader = createDamageReader(round.layoutId);
    watching = { watcher, reader, sinceMs };
    watcher.start(watchIntervalMs);
    reader.start();
  };

  const set = (next: CareerState) => {
    state = next;
    syncWatcher();
    onState(view());
  };

  const loaded = loadSettings(settingsFile).then(async ({ language }) => {
    if (language) await i18n.changeLanguage(language);
    try {
      const careerId = await adoptOldSave(
        userDataFolder,
        careersFolder,
        new Date(now()),
      );
      if (careerId) await updateSettings(settingsFile, { careerId });
    } catch (error) {
      console.warn("Old save not moved:", (error as Error).message);
    }
    state = await load();
    syncWatcher();
  });

  // Changes run one at a time: two saves at once would share the temporary file
  let queue: Promise<unknown> = loaded;
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task);
    queue = next.catch(() => {});
    return next;
  };

  /** Saves and shows a career. A failed save keeps it in memory: the next one tries again. */
  const commit = async (
    base: Pick<ReadyState, "gameFolder" | "careerId"> & Partial<ReadyState>,
    career: Career,
  ): Promise<void> => {
    const ready = readyWith(base, career);
    const saveError = await saveCareer(
      folderOf(ready.careerId),
      ready.career,
    ).then(
      () => undefined,
      (error: Error) => t("saveFailed", { reason: error.message }),
    );
    set({ ...ready, saveError });
  };

  const apply = async (
    ready: ReadyState,
    event: CareerEvent,
  ): Promise<Career> => {
    const career = applyCareerEvent(ready.career, event, catalog);
    await commit(ready, career);
    return career;
  };

  const accept = async (
    ready: ReadyState,
    { championship: { seriesId }, index }: RaceOfYear,
    report: RaceReport,
    damage: Damage | undefined,
  ) => {
    const { year } = await apply(ready, {
      type: "result-accepted",
      seriesId,
      round: index,
      report,
      damage,
    });
    const championship = year.championships.find(
      (each) => each.seriesId === seriesId,
    )!;
    if (championship.rounds[index]?.status === "scheduled")
      return notify(t("falseStart.title"), t("falseStart.body"));
    const { position, trustChange, trust } = debriefsOf(championship)[index]!;
    notify(
      t("imported.title"),
      t("imported.body", {
        series: seriesOf(seriesId).name,
        round: index + 1,
        position: positionText(t, position),
        change: signed(trustChange),
        trust,
      }),
    );
  };

  /** The same path for a watched file and for one chosen by the player. */
  const importResult = async (content: string): Promise<CommandResult> => {
    if (state.status !== "ready") return fail(t("noRaceWaiting"));
    const race = awaitingRace(state.career);
    if (!race) return fail(t("noRaceWaiting"));
    const report = parseRaceReport(content);
    if (!report) return fail(t("notAResult"));

    const { championship, round } = race;
    const { liveryId } = championship.contract;
    const match = matchResult(report, {
      layoutId: round.layoutId,
      // Its livery can leave the game during the first race: then the result itself knows the car
      carId:
        carOf(championship, installedCars) ??
        report.entries.find((entry) => entry.liveryId === liveryId)?.carId ??
        0,
      liveryId,
      rivals: rivalsOf(championship),
      installed: installedRivalsOf(championship),
    });
    if (match.kind === "unrelated") return fail(t("unrelatedResult"));
    const damage = watching?.reader.damage();
    if (match.kind === "match") await accept(state, race, report, damage);
    else
      set({
        ...state,
        doubtfulResult: { report, differences: match.differences, damage },
      });
    return OK;
  };

  const showImport = (next: AppState["ownedImport"]) => {
    ownedImport = next;
    onState(view());
  };

  /** Changes at every import and cancel: an older reading is no longer wanted. */
  let importToken = 0;
  // Two readings at once would drive the menu together
  let reading: Promise<unknown> = Promise.resolve();

  /** Outside the queue: the game can take minutes to open. */
  const importOwned = async (): Promise<CommandResult> => {
    if (!("catalogVersion" in state)) return fail(t("unknownCommand"));
    if (state.status === "ready" && awaitingRace(state.career))
      return fail(t("import.raceWaiting"));
    const token = ++importToken;
    const isWanted = () => token === importToken;
    showImport({ status: "running" });
    const read = reading.then(async (): Promise<ImportOutcome> => {
      if (!isWanted()) return { failure: "unreadable" };
      return readOwnedPictures(isWanted).catch((error: Error) => {
        console.warn("Import failed:", error.message);
        return { failure: "unreadable" as const };
      });
    });
    reading = read;
    const outcome = await read;
    if (isWanted())
      showImport(
        "failure" in outcome
          ? { status: "failed", reason: outcome.failure }
          : { status: "done", ...ownedFrom(outcome, catalog) },
      );
    return OK;
  };

  const cancelImport = (): CommandResult => {
    importToken++;
    showImport(undefined);
    return OK;
  };

  const race = async (): Promise<CommandResult> => {
    if (ownedImport?.status === "running") return fail(t("import.running"));
    const { address, atMs } = await serial(async () => {
      if (state.status !== "ready") throw new Error(t("noCareer"));
      const next = nextRaceOf(state.career.year);
      if (!next) throw new Error(t("unknownCommand"));
      const { championship, index: round } = next;
      const { seriesId, contract, aiLevel } = championship;
      const carId = carOf(championship, installedCars);
      const opponents = installedRivalsOf(championship);
      if (carId === undefined || opponents.length === 0)
        throw new Error(t("carLeftGame"));
      if (!hasLayout(catalog, next.round.layoutId))
        throw new Error(t("trackLeftGame"));
      const atMs = now();
      const career = await apply(state, {
        type: "race-launched",
        seriesId,
        round,
        atMs,
      });
      const address = raceAddress({
        ...SESSIONS,
        classId: seriesOf(seriesId).classId,
        carId,
        layoutId: next.round.layoutId,
        liveryId: contract.liveryId,
        // The engine refuses a launch without a level
        aiLevel: aiLevel!,
        opponents,
        race: { minutes: raceMinutesOf(career, championship) },
        gridPosition: opponents.length + 1,
        standing: hasStandingStart(seriesId),
      });
      return { address, atMs };
    });

    // A cancelled import may still be moving the menu
    await reading;

    // Outside the queue: it can take minutes, and the player may cancel meanwhile
    const isWanted = () =>
      state.status === "ready" &&
      awaitingRace(state.career)?.round.launchedAtMs === atMs;
    const mode = await launch(address, isWanted).catch(() => "guided" as const);
    await serial(async () => {
      if (state.status === "ready" && isWanted())
        set({ ...state, launch: mode });
    });
    return OK;
  };

  const missingOwnership = (owned: Owned): string =>
    missingTexts(owned, catalog, t).join(" ");

  /** Why the open career cannot make room for another one. */
  const leavingProblem = async (): Promise<string | undefined> => {
    if (state.status !== "ready") return undefined;
    if (awaitingRace(state.career)) return t("careers.raceWaiting");
    // Also without an error: a game update may have changed it only in memory
    await commit(state, state.career);
    return state.saveError;
  };

  /** Shows that career, and remembers it for the next start. */
  const switchTo = async (
    gameFolder: string,
    id: string,
  ): Promise<CommandResult> => {
    // First: one that cannot be opened must not be what the next start finds
    const next = await opened(gameFolder, id);
    if (next.status !== "ready") {
      onState(view());
      return fail(t("careers.unreadable"));
    }
    await updateSettings(settingsFile, { careerId: id }).catch((error: Error) =>
      console.warn("The next start opens another career:", error.message),
    );
    importToken++;
    ownedImport = undefined;
    set(next);
    return OK;
  };

  const openCareer = async (id: string): Promise<CommandResult> => {
    if (state.status !== "no-career" && state.status !== "ready")
      return fail(t("unknownCommand"));
    const problem = await leavingProblem();
    if (problem) return fail(problem);
    await readSamples();
    return switchTo(state.gameFolder, id);
  };

  const isCareerName = (name: unknown): name is string =>
    typeof name === "string" && name.trim().length <= MAX_CAREER_NAME;

  const renameCareer = async (
    id: string,
    newName: unknown,
  ): Promise<CommandResult> => {
    if (!isCareerName(newName)) return fail(t("unknownCommand"));
    const name = newName.trim() || undefined;
    if (state.status === "ready" && state.careerId === id) {
      await commit(state, { ...state.career, name });
      return OK;
    }
    const saved = await loadCareer(folderOf(id));
    if (saved.kind !== "career") return fail(t("careers.unreadable"));
    try {
      await saveCareer(folderOf(id), { ...saved.career, name });
    } catch (error) {
      return fail(t("saveFailed", { reason: (error as Error).message }));
    }
    await refreshCareers();
    onState(view());
    return OK;
  };

  const deleteCareer = async (id: string): Promise<CommandResult> => {
    if (state.status === "ready" && state.careerId === id)
      return fail(t("unknownCommand"));
    try {
      await trashFolder(folderOf(id));
    } catch (error) {
      return fail(
        t("careers.deleteFailed", { reason: (error as Error).message }),
      );
    }
    await refreshCareers();
    onState(view());
    return OK;
  };

  const createNewCareer = async (
    command: Extract<AppCommand, { type: "create-career" }>,
  ): Promise<CommandResult> => {
    if (state.status !== "no-career" && state.status !== "ready")
      return fail(t("unknownCommand"));
    const { gameFolder } = state;
    const {
      driverName,
      name = "",
      ownedCarIds,
      ownedTrackIds,
      raceFormat,
    } = command;
    if (
      typeof driverName !== "string" ||
      !driverName.trim() ||
      !isCareerName(name) ||
      !isIdList(ownedCarIds) ||
      !isIdList(ownedTrackIds) ||
      !RACE_FORMATS.includes(raceFormat)
    )
      return fail(t("invalidCareer"));
    const missing = missingOwnership({ ownedCarIds, ownedTrackIds });
    if (missing) return fail(missing);

    const createdAt = new Date(now());
    const career = startCareer(
      {
        createdAt: createdAt.toISOString(),
        seed: newSeed(),
        driverName: driverName.trim(),
        ownedCarIds,
        ownedTrackIds,
        raceMinutes: scaledMinutes(BASE_RACE_MINUTES, raceFormat),
        raceFormat,
      },
      catalog,
    );
    const problem = await leavingProblem();
    if (problem) return fail(problem);
    let id: string;
    try {
      id = await createCareer(careersFolder, {
        ...career,
        name: name.trim() || undefined,
      });
    } catch (error) {
      return fail(t("saveFailed", { reason: (error as Error).message }));
    }
    return switchTo(gameFolder, id);
  };

  const change = async (command: AppCommand): Promise<CommandResult> => {
    switch (command.type) {
      case "create-career":
        return createNewCareer(command);
      case "open-career":
      case "rename-career":
      case "delete-career": {
        const { id } = command;
        // It becomes a path: only what the list gave to the window
        if (!careers.some((entry) => entry.id === id))
          return fail(t("unknownCommand"));
        if (command.type === "open-career") return openCareer(id);
        if (command.type === "delete-career") return deleteCareer(id);
        return renameCareer(id, command.name);
      }
    }
    if (state.status !== "ready") return fail(t("noCareer"));
    if (
      bankStatusOf(state.career) === "bankrupt" &&
      command.type !== "mark-read" &&
      command.type !== "mark-all-read"
    )
      return fail(t("bank.over"));
    const race = awaitingRace(state.career);

    switch (command.type) {
      case "sign-contracts": {
        const { seats } = command;
        if (!isSeatList(seats)) return fail(t("unknownCommand"));
        // The laps driven since the app started: the player chooses the AI level right after
        await readSamples();
        await apply(state, { type: "contracts-signed", seats });
        return OK;
      }
      case "set-ai-level": {
        const { seriesId, level } = command;
        if (typeof seriesId !== "string" || !Number.isInteger(level))
          return fail(t("unknownCommand"));
        await apply(state, { type: "ai-level-set", seriesId, level });
        return OK;
      }
      case "withdraw": {
        const { seriesId } = command;
        if (typeof seriesId !== "string") return fail(t("unknownCommand"));
        await apply(state, { type: "championship-withdrawn", seriesId });
        return OK;
      }
      case "take-loan": {
        const { amount } = command;
        if (!Number.isInteger(amount)) return fail(t("unknownCommand"));
        await apply(state, { type: "loan-taken", amount });
        return OK;
      }
      case "repay-loan":
        await apply(state, { type: "loan-repaid" });
        return OK;
      case "change-ownership": {
        const { ownedCarIds, ownedTrackIds } = command;
        if (!isIdList(ownedCarIds) || !isIdList(ownedTrackIds))
          return fail(t("unknownCommand"));
        const owned = { ownedCarIds, ownedTrackIds };
        const missing = missingOwnership(owned);
        if (missing) return fail(missing);
        await apply(state, { type: "ownership-changed", ...owned });
        return OK;
      }
      case "cancel-race":
        if (!race) return fail(t("noRaceWaiting"));
        await apply(state, {
          type: "race-cancelled",
          seriesId: race.championship.seriesId,
          round: race.index,
        });
        return OK;
      case "resolve-doubtful-result": {
        const { doubtfulResult } = state;
        if (typeof command.accept !== "boolean")
          return fail(t("unknownCommand"));
        if (!doubtfulResult || !race) return fail(t("noRaceWaiting"));
        // shortcut: a refusal is not saved, so the file is asked again after a restart
        if (command.accept)
          await accept(
            state,
            race,
            doubtfulResult.report,
            doubtfulResult.damage,
          );
        else set({ ...state, doubtfulResult: undefined });
        return OK;
      }
      case "mark-read":
        if (typeof command.messageId !== "string")
          return fail(t("unknownCommand"));
        await apply(state, {
          type: "message-read",
          messageId: command.messageId,
        });
        return OK;
      case "mark-all-read":
        await apply(state, { type: "all-messages-read" });
        return OK;
      case "start-next-year": {
        // A game update may have taken what the new winter needs
        const missing = missingOwnership(state.career);
        if (missing) return fail(missing);
        await apply(state, { type: "next-year-started" });
        return OK;
      }
      default:
        return fail(t("unknownCommand"));
    }
  };

  const reload = async (): Promise<CommandResult> => {
    await serial(async () =>
      set(await load(state.status === "ready" ? state : undefined)),
    );
    return OK;
  };

  const locateGame = async (): Promise<CommandResult> => {
    const folder = await chooseFolder(t("locate"));
    if (!folder) return OK;
    if ((await readGameData(folder)) === null)
      return fail(t("wrongFolder", { folder }));
    await serial(() => updateSettings(settingsFile, { gameFolder: folder }));
    return reload();
  };

  const importFile = async (): Promise<CommandResult> => {
    if (state.status !== "ready" || !awaitingRace(state.career))
      return fail(t("noRaceWaiting"));
    const file = await chooseResultFile(t("importResult"), t("resultFiles"));
    if (!file) return OK;
    const content = await readFile(file, "utf8");
    return serial(() => importResult(content));
  };

  const exportCareers = async (): Promise<CommandResult> => {
    const file = await chooseExportFile(
      t("careers.export"),
      t("careers.fileType"),
    );
    if (!file) return OK;
    return serial(async () => {
      const all = await readCareers();
      const readable = all.flatMap(({ career }) => career ?? []);
      if (readable.length === 0) return fail(t("careers.nothingToExport"));
      try {
        await writeExport(file, readable);
      } catch (error) {
        return fail(
          t("careers.exportFailed", { reason: (error as Error).message }),
        );
      }
      const left = all.length - readable.length;
      return {
        ok: true,
        message: [
          t("careers.exported", { count: readable.length }),
          ...(left > 0 ? [t("careers.notExported", { count: left })] : []),
        ].join(" "),
      };
    });
  };

  const importCareers = async (): Promise<CommandResult> => {
    const file = await chooseCareersFile(
      t("careers.import"),
      t("careers.fileType"),
    );
    if (!file) return OK;
    const read = parseExport(await readFile(file, "utf8"));
    if ("failure" in read)
      return fail(t(`careers.importFailed.${read.failure}`));
    return serial(async () => {
      const known = new Set(
        (await readCareers()).map(({ career }) => JSON.stringify(career)),
      );
      let added = 0;
      try {
        for (const career of read.careers) {
          const text = JSON.stringify(career);
          if (known.has(text)) continue;
          await createCareer(careersFolder, career);
          known.add(text);
          added++;
        }
      } catch (error) {
        return fail(t("saveFailed", { reason: (error as Error).message }));
      } finally {
        // Those written before a failure are there
        await refreshCareers();
        onState(view());
      }
      const skipped = read.careers.length - added;
      return {
        ok: true,
        message: [
          t("careers.imported", { count: added }),
          ...(skipped > 0 ? [t("careers.skipped", { count: skipped })] : []),
        ].join(" "),
      };
    });
  };

  /** It works without a game and without a career. */
  const setLanguage = (language: unknown) =>
    serial(async () => {
      if (!isLanguage(language)) return fail(t("unknownCommand"));
      await i18n.changeLanguage(language);
      set(state);
      await updateSettings(settingsFile, { language });
      return OK;
    });

  const showUpdate = (next: AppState["update"]) => {
    update = next;
    onState(view());
  };

  /** Outside the queue: the download can take minutes. */
  const downloadUpdate = async (): Promise<CommandResult> => {
    if (!update || update.percent !== undefined)
      return fail(t("unknownCommand"));
    const { version } = update;
    showUpdate({ version, percent: 0 });
    try {
      await installUpdate((percent) => showUpdate({ version, percent }));
      return OK;
    } catch (error) {
      showUpdate({ version });
      return fail(t("update.failed", { reason: (error as Error).message }));
    }
  };

  const handle = async (command: AppCommand): Promise<CommandResult> => {
    await loaded;
    switch (command.type) {
      case "locate-game":
        return locateGame();
      case "search-again":
        return reload();
      case "import-result-file":
        return importFile();
      case "export-careers":
        return exportCareers();
      case "import-careers":
        return importCareers();
      case "race":
        return race();
      case "import-owned":
        return importOwned();
      case "cancel-import":
        return cancelImport();
      case "set-language":
        return setLanguage(command.language);
      case "install-update":
        return downloadUpdate();
      default:
        return serial(() => change(command));
    }
  };

  return {
    getState: () => loaded.then(view),
    getCatalog: () =>
      loaded.then(() => ("catalogVersion" in state ? catalog : undefined)),
    offerUpdate: (version) => loaded.then(() => showUpdate({ version })),
    // The engine throws on an illegal step: the window gets an answer, the app never crashes
    handle: (command) =>
      handle(command).catch((error: Error) => fail(error.message)),
    close: stopWatching,
    closeTexts: () => ({
      message: t("quit.message"),
      app: t("quit.app"),
      both: t("quit.both"),
      cancel: t("quit.cancel"),
    }),
  };
};
