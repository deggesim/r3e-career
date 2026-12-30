import type { RaceFormat } from "../core/series";
import type { AiLevelSuggestion } from "../core/aiLevel";
import type { Career } from "../core/careerYear";
import type { CareerCatalog } from "../core/catalog";
import type { Damage } from "../core/damage";
import type { SponsorGoal } from "../core/ladder";
import type { Difference } from "../core/matchResult";
import type { OwnedContent } from "../core/ownedContent";
import type { RaceReport } from "../core/raceReport";
import type { Language } from "./i18n";

/**
 * Everything the window shows, except the catalog of the game, which is too large to travel with
 * every state: the window asks for it again when `catalogVersion` changes.
 */
export type AppState = CareerState & {
  language: Language;
  /** All of them, the one started first at the top. */
  careers: CareerEntry[];
  /** A new version of the app. `percent` is there from when the player asks for it. */
  update?: { version: string; percent?: number };
  /** What the player owns, read from RaceRoom before a new career. */
  ownedImport?:
    | { status: "running" }
    | ({ status: "done" } & OwnedContent)
    | { status: "failed"; reason: ImportFailure };
};

/** A career in the list. One that cannot be opened has only the reason. */
export type CareerEntry = { id: string; isOpen?: true } & (
  | (Pick<Career, "name" | "driverName" | "createdAt" | "reputation"> & {
      year: number;
      isBankrupt?: true;
    })
  | { problem: "too-new" | "too-old" | "damaged" }
);

/** `no-menu`: RaceRoom's menu did not answer. `unreadable`: it did, without the lists. */
export type ImportFailure = "no-menu" | "unreadable";

export type CareerState =
  | { status: "game-not-found"; searched: string[] }
  /** The game has no series of the ladder. */
  | { status: "game-outdated"; gameFolder: string }
  | {
      /** None was opened yet, or the last one cannot be opened: the list tells why. */
      status: "no-career";
      gameFolder: string;
      catalogVersion: number;
    }
  | {
      status: "ready";
      gameFolder: string;
      catalogVersion: number;
      /** Of the open career in the list. */
      careerId: string;
      career: Career;
      /** One for each championship of the running year, by series id. */
      suggestedAiLevels: Record<string, AiLevelSuggestion>;
      /** The career cannot go on with the cars and tracks of this game: the player must choose them again. */
      needsOwnership?: true;
      /** The save was damaged and its backup was opened. */
      fromBackup?: boolean;
      /** How the round awaiting a result was started. Not saved: after a restart it is `guided`. */
      launch?: "automatic" | "guided";
      /** What the player copies into the game's menu for the race that is waiting. */
      checklist?: {
        /** Only the rivals still in the game, as in the automatic launch. */
        opponents: number;
        /** Absent, like the number, when the livery has left the game. */
        carName?: string;
        number?: string;
      };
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
      /** The career's name. Empty or missing, the driver's name shows. */
      name?: string;
      ownedCarIds: number[];
      ownedTrackIds: number[];
      raceFormat: RaceFormat;
    }
  | { type: "open-career"; id: string }
  /** An empty name takes it away. */
  | { type: "rename-career"; id: string; name: string }
  | { type: "delete-career"; id: string }
  | { type: "export-careers" }
  | { type: "import-careers" }
  | {
      type: "sign-contracts";
      seats: {
        seriesId: string;
        liveryId: number;
        raceMinutes?: number;
        sponsor?: SponsorGoal;
      }[];
    }
  | { type: "set-ai-level"; seriesId: string; level: number }
  | { type: "withdraw"; seriesId: string }
  | { type: "take-loan"; amount: number }
  /** Before the last instalment. */
  | { type: "repay-loan" }
  | {
      type: "change-ownership";
      ownedCarIds: number[];
      ownedTrackIds: number[];
    }
  | { type: "import-owned" }
  /** Also forgets a finished import. */
  | { type: "cancel-import" }
  | { type: "race" }
  | { type: "cancel-race" }
  | { type: "import-result-file" }
  | { type: "resolve-doubtful-result"; accept: boolean }
  | { type: "mark-read"; messageId: string }
  | { type: "mark-all-read" }
  | { type: "start-next-year" }
  | { type: "set-language"; language: Language }
  | { type: "install-update" };

/** `message` tells the player why it failed, or what was done when the screen does not show it. */
export type CommandResult =
  { ok: true; message?: string } | { ok: false; message: string };

export const MAX_CAREER_NAME = 40;

/** Available in the window as `window.app`. */
export type AppBridge = {
  getState: () => Promise<AppState>;
  /** What the installed game has. Undefined when there is no game to play. */
  getCatalog: () => Promise<CareerCatalog | undefined>;
  send: (command: AppCommand) => Promise<CommandResult>;
  onState: (listener: (state: AppState) => void) => () => void;
  minimizeWindow: () => void;
  /** Maximizes, or restores a maximized window. */
  toggleMaximizeWindow: () => void;
  closeWindow: () => void;
};
