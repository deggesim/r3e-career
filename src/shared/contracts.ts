import type { AiLevelSuggestion } from "../core/aiLevel";
import type { CareerFile } from "../core/career";
import type { Damage } from "../core/damage";
import type { GameCatalog } from "../core/gameData";
import type { Difference } from "../core/matchResult";
import type { RaceReport } from "../core/raceReport";
import type { Language } from "./i18n";

/** Everything the window shows. The main process owns it and sends it whole. */
export type AppState = CareerState & { language: Language };

export type CareerState =
  | { status: "game-not-found"; searched: string[] }
  | { status: "game-outdated"; gameFolder: string; seriesName: string }
  | {
      status: "no-career";
      gameFolder: string;
      catalog: GameCatalog;
      /** Why the saved career was not opened. Creating a new one archives it: nothing is lost. */
      problem?: "career-too-new" | "career-damaged";
    }
  | {
      status: "ready";
      gameFolder: string;
      catalog: GameCatalog;
      career: CareerFile;
      suggestedAiLevel: AiLevelSuggestion;
      /** The save was damaged and its backup was opened. */
      fromBackup?: boolean;
      /** How the round awaiting a result was started. Not saved: after a restart it is `guided`. */
      launch?: "automatic" | "guided";
      /** A result that looks right but not entirely: the player decides. */
      doubtfulResult?: {
        report: RaceReport;
        differences: Difference[];
        /** Read before the question: the player may race again before the answer. */
        damage?: Damage;
      };
      /** Set until a save succeeds. The career is still in memory. */
      saveError?: string;
    };

/** The state while a career is open. */
export type ReadyState = Extract<CareerState, { status: "ready" }>;

/** What the player can ask for. Never a path, a URL or a result. */
export type AppCommand =
  | { type: "locate-game" }
  | { type: "search-again" }
  | {
      type: "create-career";
      driverName: string;
      ownedTrackIds: number[];
      raceMinutes: number;
    }
  | { type: "accept-contract"; liveryId: number }
  | { type: "set-ai-level"; level: number }
  | { type: "race" }
  | { type: "cancel-race" }
  | { type: "import-result-file" }
  | { type: "resolve-doubtful-result"; accept: boolean }
  | { type: "mark-read"; messageId: string }
  | { type: "start-next-season" }
  | { type: "set-language"; language: Language };

export type CommandResult = { ok: true } | { ok: false; message: string };

/** Available in the window as `window.app`. */
export type AppBridge = {
  getState: () => Promise<AppState>;
  send: (command: AppCommand) => Promise<CommandResult>;
  onState: (listener: (state: AppState) => void) => () => void;
  minimizeWindow: () => void;
  /** Maximizes, or restores a maximized window. */
  toggleMaximizeWindow: () => void;
  closeWindow: () => void;
};
