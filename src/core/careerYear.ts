import type { Damage } from "./damage";
import type { Band, SponsorGoal } from "./ladder";
import type { RaceReport } from "./raceReport";
import type { Level } from "./series";
import type { RaceFormat } from "./series";

/** A seat in one championship: the livery decides team and car. */
export type Contract = {
  teamName: string;
  liveryId: number;
  /** With the level, it decides salary and repairs: see `termsOf`. */
  band: Band;
  level: Level;
  /** The team expects this place or a better one, on average over the races. */
  target: number;
  /** Paid when signing. Missing when the team pays the driver. */
  price?: number;
  /** Signed by a driver nobody knew yet: see `isUnknown`. */
  rookie?: true;
  /** Paid at the end when the target is met: see `targetBonusOf`. Missing without a salary, and in older saves. */
  targetBonus?: number;
};

export type Round = {
  layoutId: number;
  /** UTC, written "2027-03-07". */
  date: string;
  status: "scheduled" | "awaiting-result" | "done";
  /** How many times the race was launched. */
  attempts: number;
  /** The level of the last launch. Missing in the rounds launched before it was saved. */
  aiLevel?: number;
  /** Set while awaiting a result: older files are ignored. */
  launchedAtMs?: number;
  report?: RaceReport;
  /** Of the player's car. Missing when it was not read: then nothing is charged. */
  damage?: Damage;
  /** Of the loan open then, taken by the bank after this race. */
  instalment?: number;
};

/** Everything needed to turn it into a championship: nothing is drawn again when signing. */
export type Offer = {
  seriesId: string;
  turn: number;
  contract: Contract;
  /** The team of last year, in the same series. */
  isRenewal?: true;
  grid: number[];
  rounds: { layoutId: number; date: string }[];
};

export type Championship = {
  seriesId: string;
  contract: Contract;
  /** Livery ids, the player's included. */
  grid: number[];
  aiLevel?: number;
  /** Fixed when signed. Missing in older saves: see `raceMinutesOf`. */
  raceMinutes?: number;
  /** Chosen when signing: see `sponsorStatusOf`. */
  sponsor?: SponsorGoal;
  /** Its brand. Missing in older saves: see `brandOf`. */
  sponsorId?: string;
  rounds: Round[];
  /** Its rounds are then only those already raced. */
  withdrawn?: true;
};

export type Year = {
  /** The calendar year, for example 2027. */
  number: number;
  phase: "offers" | "racing" | "finished";
  offers: Offer[];
  championships: Championship[];
  /** Set when the year closes. */
  result?: { reputation: number };
};

/** With the terms it had when it was taken. `paid`: how many instalments. */
export type Loan = {
  amount: number;
  rate: number;
  races: number;
  paid: number;
};

/** Money from or to the bank that no round holds: instalments are on their rounds. */
export type LoanMove = {
  kind: "loan" | "payoff";
  amount: number;
  date: string;
  /** Of the career. */
  year: number;
};

/** `letterOf` writes the text from `kind`, `params` and the career. */
export type CareerMessage = {
  id: string;
  year: number;
  seriesId?: string;
  /** Index in the championship's rounds. */
  round?: number;
  kind:
    | "team-welcome"
    | "race-comment"
    | "trust-low"
    | "championship-closed"
    | "sponsor-signed"
    | "sponsor-closed"
    | "loan-granted"
    | "loan-repaid"
    | "bankrupt"
    | "year-summary"
    | "offers-open";
  params: Record<string, string | number>;
  read: boolean;
};

/** The whole save file. Standings, trust and money are not here: `championship.ts` derives them. */
export type Career = {
  schemaVersion: 3;
  createdAt: string;
  seed: string;
  /** Given by the player to tell the careers apart. Without it, the driver's name does. */
  name?: string;
  driverName: string;
  ownedCarIds: number[];
  ownedTrackIds: number[];
  raceMinutes: number;
  /** Scales the table of race lengths. Missing in older saves. */
  raceFormat?: RaceFormat;
  /** From 0 to 100. Changes only at the end of a year. */
  reputation: number;
  /** Money at the start of the running year, and the loan taken since. `balanceOf` gives today's. */
  balance: number;
  /** The open one: see `bankStatusOf`. */
  loan?: Loan;
  /** Oldest first. Missing until the first loan. */
  loanMoves?: LoanMove[];
  /** By series id, then by team name. */
  prestige: Record<string, Record<string, number>>;
  year: Year;
  /** The years before the running one, oldest first. */
  history: Year[];
  messages: CareerMessage[];
};

/** A championship is named by its series id, a round by its index in the championship. */
export type CareerEvent =
  | {
      type: "contracts-signed";
      seats: {
        seriesId: string;
        liveryId: number;
        raceMinutes?: number;
        sponsor?: SponsorGoal;
      }[];
    }
  | { type: "ai-level-set"; seriesId: string; level: number }
  | { type: "race-launched"; seriesId: string; round: number; atMs: number }
  | { type: "race-cancelled"; seriesId: string; round: number }
  | {
      type: "result-accepted";
      seriesId: string;
      round: number;
      report: RaceReport;
      damage?: Damage;
    }
  | { type: "championship-withdrawn"; seriesId: string }
  | { type: "loan-taken"; amount: number }
  | { type: "loan-repaid" }
  | {
      type: "ownership-changed";
      ownedCarIds: number[];
      ownedTrackIds: number[];
    }
  | { type: "next-year-started" }
  | { type: "message-read"; messageId: string }
  | { type: "all-messages-read" };
