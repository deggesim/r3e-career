import { readCatalog } from "../core/gameData";
import { CLIO_CUP } from "../core/series";
import type { AppCommand, AppState, CommandResult } from "../shared/contracts";
import { texts } from "../shared/texts";
import { findGame, readGameData } from "./gameFiles";
import { loadSettings, saveSettings } from "./settings";

type HostOptions = {
  settingsFile: string;
  findSteamFolders: () => Promise<string[]>;
  /** Asks the player for a folder. Undefined when they cancel. */
  chooseFolder: () => Promise<string | undefined>;
  onState: (state: AppState) => void;
};

export type AppHost = {
  getState: () => Promise<AppState>;
  handle: (command: AppCommand) => Promise<CommandResult>;
};

/** Owns the state of the app. The window only shows it and sends commands. */
export const createAppHost = ({
  settingsFile,
  findSteamFolders,
  chooseFolder,
  onState,
}: HostOptions): AppHost => {
  const load = async (): Promise<AppState> => {
    const { gameFolder } = await loadSettings(settingsFile);
    const { game, searched } = await findGame(
      await findSteamFolders(),
      gameFolder,
    );
    if (!game) return { status: "game-not-found", searched };

    const catalog = readCatalog(game.dataText, CLIO_CUP);
    return catalog && catalog.seats.length > 0
      ? { status: "no-career", gameFolder: game.folder, catalog }
      : {
          status: "game-outdated",
          gameFolder: game.folder,
          seriesName: CLIO_CUP.name,
        };
  };

  let state = load();

  const reload = async (): Promise<CommandResult> => {
    state = load();
    onState(await state);
    return { ok: true };
  };

  const locateGame = async (): Promise<CommandResult> => {
    const folder = await chooseFolder();
    if (!folder) return { ok: true };
    if ((await readGameData(folder)) === null) {
      return { ok: false, message: texts.wrongFolder(folder) };
    }
    await saveSettings(settingsFile, { gameFolder: folder });
    return reload();
  };

  return {
    getState: () => state,
    handle: async (command) => {
      switch (command.type) {
        case "locate-game":
          return locateGame();
        case "search-again":
          return reload();
        default:
          return { ok: false, message: texts.unknownCommand };
      }
    },
  };
};
