import type { Damage } from "./damage";
import type { RaceReport } from "./raceReport";

/** A seat for one season: the livery decides team and car. */
export type Contract = {
  teamName: string;
  liveryId: number;
  /** Championship position the team expects, or better. It also decides salary and repairs: see `termsOf`. */
  target: number;
  /** Paid when signing. Only for a seat that the player buys. */
  price?: number;
};

export type Round = {
  layoutId: number;
  status: "scheduled" | "awaiting-result" | "done";
  /** How many times the race was launched. */
  attempts: number;
  /** Set while awaiting a result: older files are ignored. */
  launchedAtMs?: number;
  report?: RaceReport;
  /** Of the player's car. Missing when it was not read: then nothing is charged. */
  damage?: Damage;
};

export type Season = {
  number: number;
  phase: "offers" | "racing" | "finished";
  offers: Contract[];
  contract?: Contract;
  aiLevel?: number;
  rounds: Round[];
};

export type SeasonSummary = {
  number: number;
  contract: Contract;
  aiLevel: number;
  finalPosition: number;
  trust: number;
  reputationAfter: number;
  /** Before clearing a debt. Missing in the seasons played before there was money. */
  earnings?: number;
  /** Moved here when the next season starts. Missing in older seasons, played before the app kept them. */
  rounds?: Round[];
};

/** The interface writes the text from `kind` and `params`. */
export type CareerMessage = {
  id: string;
  season: number;
  /** Index in the season's rounds. */
  round?: number;
  kind: "race-comment" | "trust-low" | "season-summary" | "offers-open";
  params: Record<string, string | number>;
  read: boolean;
};

/** The whole save file. Standings and trust are not here: `season.ts` derives them. */
export type CareerFile = {
  schemaVersion: 2;
  createdAt: string;
  seed: string;
  driverName: string;
  seriesId: string;
  ownedTrackIds: number[];
  raceMinutes: number;
  /** From 0 to 100. Changes only at the end of a season. */
  reputation: number;
  /** Money at the start of the running season, in euros. `balanceOf` gives today's. */
  balance: number;
  /** By team name: a car can have the team id of another team. */
  teamPrestige: Record<string, number>;
  season: Season;
  history: SeasonSummary[];
  messages: CareerMessage[];
};

/** Rounds are indexes in the season's rounds. */
export type CareerEvent =
  | { type: "contract-accepted"; liveryId: number }
  | { type: "ai-level-set"; level: number }
  | { type: "race-launched"; round: number; atMs: number }
  | { type: "race-cancelled"; round: number }
  | {
      type: "result-accepted";
      round: number;
      report: RaceReport;
      damage?: Damage;
    }
  | { type: "next-season-started" }
  | { type: "message-read"; messageId: string };
