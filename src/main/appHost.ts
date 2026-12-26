import { readFile } from "node:fs/promises";
import path from "node:path";
import { readAiSamples, suggestAiLevel, type AiSample } from "../core/aiLevel";
import { missingLayouts } from "../core/calendar";
import type { CareerEvent, CareerFile, Round } from "../core/career";
import { applyEvent, createCareer } from "../core/engine";
import { readCatalog } from "../core/gameData";
import { matchResult } from "../core/matchResult";
import { parseRaceReport, type RaceReport } from "../core/raceReport";
import { raceAddress } from "../core/raceSetup";
import { debriefsOf, nextRoundOf } from "../core/season";
import { CLIO_CUP } from "../core/series";
import type { AppCommand, AppState, CommandResult } from "../shared/contracts";
import { texts } from "../shared/texts";
import { archiveCareer, loadCareer, saveCareer } from "./careerFile";
import { findGame, readGameData } from "./gameFiles";
import { createResultWatcher, type ResultWatcher } from "./resultWatcher";
import { loadSettings, saveSettings } from "./settings";

type HostOptions = {
  /** Holds career.json, settings.json and the archive. */
  userDataFolder: string;
  resultsFolder: string;
  aiAdaptationFile: string;
  findSteamFolders: () => Promise<string[]>;
  /** Asks the player for a folder. Undefined when they cancel. */
  chooseFolder: () => Promise<string | undefined>;
  /** Asks the player for a result file. Undefined when they cancel. */
  chooseResultFile: () => Promise<string | undefined>;
  launch: (address: string) => Promise<"automatic" | "guided">;
  notify: (title: string, body: string) => void;
  onState: (state: AppState) => void;
  now: () => number;
  newSeed: () => string;
  watchIntervalMs?: number;
};

export type AppHost = {
  getState: () => Promise<AppState>;
  handle: (command: AppCommand) => Promise<CommandResult>;
  /** Stops watching the results folder. */
  close: () => void;
};

type ReadyState = Extract<AppState, { status: "ready" }>;

const OK: CommandResult = { ok: true };
const fail = (message: string): CommandResult => ({ ok: false, message });

const awaitingRound = ({ season }: CareerFile): Round | undefined => {
  const round = season.rounds[nextRoundOf(season)];
  return round?.status === "awaiting-result" ? round : undefined;
};

/** Owns the state of the app. The window only shows it and sends commands. */
export const createAppHost = ({
  userDataFolder,
  resultsFolder,
  aiAdaptationFile,
  findSteamFolders,
  chooseFolder,
  chooseResultFile,
  launch,
  notify,
  onState,
  now,
  newSeed,
  watchIntervalMs,
}: HostOptions): AppHost => {
  const settingsFile = path.join(userDataFolder, "settings.json");
  let state: AppState;
  let samples: AiSample[] = [];
  let watching: { watcher: ResultWatcher; sinceMs: number } | undefined;

  const suggest = (career: CareerFile) =>
    suggestAiLevel(
      samples,
      CLIO_CUP.classId,
      career.season.rounds.map(({ layoutId }) => layoutId),
    );

  const load = async (): Promise<AppState> => {
    const { gameFolder } = await loadSettings(settingsFile);
    const { game, searched } = await findGame(
      await findSteamFolders(),
      gameFolder,
    );
    if (!game) return { status: "game-not-found", searched };

    const catalog = readCatalog(game.dataText, CLIO_CUP);
    if (!catalog || catalog.seats.length === 0)
      return {
        status: "game-outdated",
        gameFolder: game.folder,
        seriesName: CLIO_CUP.name,
      };

    // Missing before the player's first races against the AI
    samples = readAiSamples(
      await readFile(aiAdaptationFile, "utf8").catch(() => ""),
    );
    const loaded = await loadCareer(userDataFolder);
    const base = { gameFolder: game.folder, catalog };
    if (loaded.kind === "none") return { status: "no-career", ...base };
    if (loaded.kind !== "career")
      return {
        status: "no-career",
        ...base,
        problem:
          loaded.kind === "too-new" ? "career-too-new" : "career-damaged",
      };
    const { career, fromBackup } = loaded;
    return {
      status: "ready",
      ...base,
      career,
      suggestedAiLevel: suggest(career),
      fromBackup,
      launch: awaitingRound(career) ? "guided" : undefined,
    };
  };

  /** Watches the results folder only while a round awaits its result. */
  const syncWatcher = () => {
    const sinceMs =
      state.status === "ready"
        ? awaitingRound(state.career)?.launchedAtMs
        : undefined;
    if (watching?.sinceMs === sinceMs) return;
    watching?.watcher.stop();
    watching = undefined;
    if (sinceMs === undefined) return;

    const watcher = createResultWatcher({
      directory: resultsFolder,
      sinceMs,
      onFile: ({ fileName, content }) => {
        void serial(async () => {
          // A file of a race cancelled in the meantime
          if (watching?.watcher !== watcher) return;
          const result = await importResult(content);
          // A rejected file is never read again: this line is its only trace
          console.log(
            `Result file ${fileName}:`,
            result.ok ? "accepted" : result.message,
          );
        }).catch((error: unknown) => console.warn("Result import:", error));
      },
      onError: (error) => console.warn("Result watcher:", error.message),
    });
    console.log("Waiting for a result in", resultsFolder);
    watching = { watcher, sinceMs };
    watcher.start(watchIntervalMs);
  };

  const set = (next: AppState) => {
    state = next;
    syncWatcher();
    onState(next);
  };

  const loaded = load().then((next) => {
    state = next;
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
    base: Omit<ReadyState, "career" | "suggestedAiLevel">,
    career: CareerFile,
  ): Promise<void> => {
    const saveError = await saveCareer(userDataFolder, career).then(
      () => undefined,
      (error: Error) => texts.saveFailed(error.message),
    );
    set({
      ...base,
      ...(awaitingRound(career)
        ? {}
        : { launch: undefined, doubtfulResult: undefined }),
      career,
      suggestedAiLevel: suggest(career),
      saveError,
    });
  };

  const apply = async (
    ready: ReadyState,
    event: CareerEvent,
  ): Promise<CareerFile> => {
    const career = applyEvent(ready.career, event, ready.catalog);
    await commit(ready, career);
    return career;
  };

  const accept = async (ready: ReadyState, report: RaceReport) => {
    const round = nextRoundOf(ready.career.season);
    const { season } = await apply(ready, {
      type: "result-accepted",
      round,
      report,
    });
    if (season.rounds[round]?.status === "scheduled")
      return notify(texts.falseStart.title, texts.falseStart.body);
    const { position, trustChange, trust } = debriefsOf(season).at(-1)!;
    notify(
      texts.imported.title,
      texts.imported.body(round + 1, position, trustChange, trust),
    );
  };

  /** The same path for a watched file and for one chosen by the player. */
  const importResult = async (content: string): Promise<CommandResult> => {
    if (state.status !== "ready") return fail(texts.noRaceWaiting);
    const round = awaitingRound(state.career);
    const { contract } = state.career.season;
    if (!round || !contract) return fail(texts.noRaceWaiting);
    const report = parseRaceReport(content);
    if (!report) return fail(texts.notAResult);

    const match = matchResult(report, {
      layoutId: round.layoutId,
      carId: CLIO_CUP.carId,
      liveryId: contract.liveryId,
      cars: state.catalog.seats.length,
    });
    if (match.kind === "unrelated") return fail(texts.unrelatedResult);
    if (match.kind === "match") await accept(state, report);
    else
      set({
        ...state,
        doubtfulResult: { report, differences: match.differences },
      });
    return OK;
  };

  const race = async (): Promise<CommandResult> => {
    const { address, atMs } = await serial(async () => {
      if (state.status !== "ready") throw new Error(texts.noCareer);
      const atMs = now();
      const index = nextRoundOf(state.career.season);
      const { catalog } = state;
      const { season, raceMinutes } = await apply(state, {
        type: "race-launched",
        round: index,
        atMs,
      });
      const address = raceAddress({
        ...CLIO_CUP,
        layoutId: season.rounds[index]!.layoutId,
        liveryId: season.contract!.liveryId,
        aiLevel: season.aiLevel!,
        opponents: catalog.seats.length - 1,
        race: { minutes: raceMinutes },
        gridPosition: catalog.seats.length,
      });
      return { address, atMs };
    });

    // Outside the queue: it can take minutes, and the player may cancel meanwhile
    const mode = await launch(address).catch(() => "guided" as const);
    await serial(async () => {
      if (
        state.status === "ready" &&
        awaitingRound(state.career)?.launchedAtMs === atMs
      )
        set({ ...state, launch: mode });
    });
    return OK;
  };

  const createNewCareer = async (
    command: Extract<AppCommand, { type: "create-career" }>,
  ): Promise<CommandResult> => {
    if (state.status !== "no-career" && state.status !== "ready")
      return fail(texts.unknownCommand);
    const { catalog, gameFolder } = state;
    const { driverName, ownedTrackIds, raceMinutes } = command;
    if (
      typeof driverName !== "string" ||
      !driverName.trim() ||
      !Array.isArray(ownedTrackIds) ||
      !Number.isInteger(raceMinutes) ||
      raceMinutes < 1
    )
      return fail(texts.invalidCareer);
    const missing = missingLayouts(catalog.tracks, ownedTrackIds);
    if (missing > 0) return fail(texts.missingLayouts(missing));

    const createdAt = new Date(now());
    const career = createCareer(
      {
        createdAt: createdAt.toISOString(),
        seed: newSeed(),
        driverName: driverName.trim(),
        seriesId: CLIO_CUP.id,
        ownedTrackIds,
        raceMinutes,
      },
      catalog,
    );
    await archiveCareer(userDataFolder, createdAt);
    await commit({ status: "ready", gameFolder, catalog }, career);
    return OK;
  };

  const change = async (command: AppCommand): Promise<CommandResult> => {
    if (command.type === "create-career") return createNewCareer(command);
    if (state.status !== "ready") return fail(texts.noCareer);
    const round = nextRoundOf(state.career.season);

    switch (command.type) {
      case "accept-contract":
        await apply(state, {
          type: "contract-accepted",
          liveryId: command.liveryId,
        });
        return OK;
      case "set-ai-level":
        await apply(state, { type: "ai-level-set", level: command.level });
        return OK;
      case "cancel-race":
        await apply(state, { type: "race-cancelled", round });
        return OK;
      case "resolve-doubtful-result": {
        const { doubtfulResult } = state;
        if (!doubtfulResult) return fail(texts.noRaceWaiting);
        // shortcut: a refusal is not saved, so the file is asked again after a restart
        if (command.accept) await accept(state, doubtfulResult.report);
        else set({ ...state, doubtfulResult: undefined });
        return OK;
      }
      case "mark-read":
        await apply(state, {
          type: "message-read",
          messageId: command.messageId,
        });
        return OK;
      case "start-next-season":
        await apply(state, { type: "next-season-started" });
        return OK;
      default:
        return fail(texts.unknownCommand);
    }
  };

  const reload = async (): Promise<CommandResult> => {
    await serial(async () => set(await load()));
    return OK;
  };

  const locateGame = async (): Promise<CommandResult> => {
    const folder = await chooseFolder();
    if (!folder) return OK;
    if ((await readGameData(folder)) === null)
      return fail(texts.wrongFolder(folder));
    await saveSettings(settingsFile, { gameFolder: folder });
    return reload();
  };

  const importFile = async (): Promise<CommandResult> => {
    if (state.status !== "ready" || !awaitingRound(state.career))
      return fail(texts.noRaceWaiting);
    const file = await chooseResultFile();
    if (!file) return OK;
    const content = await readFile(file, "utf8");
    return serial(() => importResult(content));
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
      default:
        return serial(() => change(command));
    }
  };

  return {
    getState: () => loaded.then(() => state),
    // The engine throws on an illegal step: the window gets an answer, the app never crashes
    handle: (command) =>
      handle(command).catch((error: Error) => fail(error.message)),
    close: () => watching?.watcher.stop(),
  };
};
