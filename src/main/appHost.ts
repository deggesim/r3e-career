import { readFile } from "node:fs/promises";
import path from "node:path";
import { readAiSamples, suggestAiLevel, type AiSample } from "../core/aiLevel";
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
import type {
  AppBridge,
  AppCommand,
  AppState,
  CareerState,
  CommandResult,
  ReadyState,
} from "../shared/contracts";
import type { DamageReader } from "./damageReader";
import { findGame, readGameData } from "./gameFiles";
import type { ImportOutcome } from "./ownedImporter";
import { createResultWatcher, type ResultWatcher } from "./resultWatcher";
import { loadSettings, updateSettings } from "./settings";
import { archiveCareer, loadCareer, saveCareer } from "./careerFile";

type HostOptions = {
  /** Holds career.json, settings.json and the archive. */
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
  if (awaitingRace(career)) return false;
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

/** Owns the state of the app. The window only shows it and sends commands. */
export const createAppHost = ({
  userDataFolder,
  resultsFolder,
  aiAdaptationFile,
  findSteamFolders,
  preferredLanguages,
  chooseFolder,
  chooseResultFile,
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
  let state: CareerState;
  let update: AppState["update"];
  let ownedImport: AppState["ownedImport"];
  const i18n = createI18n(resolveSystemLanguage(preferredLanguages));
  const { t } = i18n;
  /** The state as the window gets it. */
  const view = (): AppState => ({
    ...state,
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
    base: Pick<ReadyState, "gameFolder"> & Partial<ReadyState>,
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

  /** An open career is kept as it is: its last change may not be in the file. */
  const load = async (open?: ReadyState): Promise<CareerState> => {
    const { gameFolder } = await loadSettings(settingsFile);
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
    const base = { gameFolder: game.folder, catalogVersion };
    if (open) return readyWith({ ...open, ...base }, open.career);
    const loaded = await loadCareer(userDataFolder);
    if (loaded.kind === "none") return { status: "no-career", ...base };
    if (loaded.kind !== "career")
      return {
        status: "no-career",
        ...base,
        problem: `career-${loaded.kind}`,
      };
    const { career, fromBackup } = loaded;
    return readyWith({ ...base, fromBackup, launch: "guided" }, career);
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
    base: Pick<ReadyState, "gameFolder"> & Partial<ReadyState>,
    career: Career,
  ): Promise<void> => {
    const ready = readyWith(base, career);
    const saveError = await saveCareer(userDataFolder, ready.career).then(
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

  const createNewCareer = async (
    command: Extract<AppCommand, { type: "create-career" }>,
  ): Promise<CommandResult> => {
    if (state.status !== "no-career" && state.status !== "ready")
      return fail(t("unknownCommand"));
    const { gameFolder } = state;
    const { driverName, ownedCarIds, ownedTrackIds, raceFormat } = command;
    if (
      typeof driverName !== "string" ||
      !driverName.trim() ||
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
    await archiveCareer(userDataFolder, createdAt);
    importToken++;
    ownedImport = undefined;
    await commit({ gameFolder }, career);
    return OK;
  };

  const change = async (command: AppCommand): Promise<CommandResult> => {
    if (command.type === "create-career") return createNewCareer(command);
    if (state.status !== "ready") return fail(t("noCareer"));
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
  };
};
