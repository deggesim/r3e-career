import { MIN_DAMAGE, PARTS, type Damage, type Part } from "./damage";
import type { RaceReport } from "./raceReport";

export const ROUNDS = 8;
/** Fewer than this and every season would look the same. */
export const MIN_LAYOUTS = 4;

export const AI_LEVEL = { min: 80, max: 120, default: 90 } as const;
/** The AI level can be corrected until this many results are in. */
export const AI_LEVEL_LOCK = 2;

export const START_TRUST = 50;
export const START_REPUTATION = 20;
/** Below this the team offers no renewal. */
export const RENEWAL_TRUST = 40;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** All the money is in whole euros. Checked on simulated careers: see the economy spec. */
export const START_BALANCE = 5000;
/** One at a time. The rate is for the whole loan, paid back in an instalment after each of these races. */
export const LOANS = [
  { amount: 5000, rate: 0.05, races: 8 },
  { amount: 10_000, rate: 0.1, races: 16 },
  { amount: 20_000, rate: 0.15, races: 24 },
];
export const PRIZE_PER_POINT = 100;
/** For each point of prestige that the reputation does not cover, multiplied by the level. */
export const SEAT_PRICE = 525;
/** Of every level 1 seat but one, for a driver nobody knows yet. */
export const ROOKIE_SEAT_PRICE = 2500;
const PART_PRICES: Record<Part, number> = {
  engine: 10_000,
  transmission: 5000,
  aerodynamics: 2000,
  suspension: 4000,
};

/** Of the whole championship, for the sponsor who wants a clean driver. */
export const MAX_CLEAN_HITS = 4;
/** Final place in the championship, for the sponsor who wants to be seen at the top. */
export const PODIUM_PLACE = 3;

export const repairCost = ({ parts }: Damage): number =>
  Math.round(
    PARTS.filter((part) => parts[part] >= MIN_DAMAGE).reduce(
      (total, part) => total + PART_PRICES[part] * parts[part],
      0,
    ),
  );

/** One place is one point, so the app can explain it. `null` means not classified. */
export const trustChange = (target: number, position: number | null): number =>
  position === null ? -10 : clamp(target - position, -8, 8);

/**
 * The player left before completing a lap: the race can be run again.
 * From the first lap on, leaving counts as not classified: see `classify`.
 */
export const isFalseStart = (
  { entries }: RaceReport,
  playerLiveryId: number,
): boolean =>
  entries.some(
    (entry) => entry.liveryId === playerLiveryId && entry.laps === 0,
  );
