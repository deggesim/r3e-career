import type { GameCatalog } from "../core/gameData";

/** Everything the window shows. The main process owns it and sends it whole. */
export type AppState =
  | { status: "game-not-found"; searched: string[] }
  | { status: "game-outdated"; gameFolder: string; seriesName: string }
  | { status: "no-career"; gameFolder: string; catalog: GameCatalog };

/** What the player can ask for. Never a path, a URL or a result. */
export type AppCommand = { type: "locate-game" } | { type: "search-again" };

export type CommandResult = { ok: true } | { ok: false; message: string };

/** Available in the window as `window.app`. */
export interface AppBridge {
  getState: () => Promise<AppState>;
  send: (command: AppCommand) => Promise<CommandResult>;
  onState: (listener: (state: AppState) => void) => () => void;
}
