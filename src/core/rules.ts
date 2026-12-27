import type { Contract } from "./career";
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

/** Checked on simulated careers with 23 and 29 cars. */
export const targetFor = (prestige: number): number => {
  if (prestige >= 70) return 5;
  return prestige >= 40 ? 10 : 16;
};

/** All the money is in whole euros. Checked on simulated careers: see the economy spec. */
export const START_BALANCE = 5000;
export const PRIZE_PER_POINT = 100;
/** For each point of prestige above the teams that want the player. */
export const SEAT_PRICE = 1500;
const PART_PRICES: Record<Part, number> = {
  engine: 10_000,
  transmission: 5000,
  aerodynamics: 2000,
  suspension: 4000,
};

/** Strong teams pay more and charge less. Who buys the seat gets no salary. */
export const termsOf = ({
  target,
  price,
}: Contract): { salary: number; repairShare: number } => {
  const terms =
    target <= 5
      ? { salary: 4000, repairShare: 0.1 }
      : target <= 10
        ? { salary: 2500, repairShare: 0.3 }
        : { salary: 1500, repairShare: 0.5 };
  return price === undefined ? terms : { ...terms, salary: 0 };
};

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

export const reputationChange = (
  target: number,
  finalPosition: number,
): number =>
  clamp(2 * (target - finalPosition), -10, 15) + (finalPosition === 1 ? 10 : 0);

/**
 * Even the easiest target was out of reach. A missed harder one says nothing: the next
 * offers come from weaker teams.
 */
export const isAiTooStrong = (target: number, finalPosition: number): boolean =>
  target === targetFor(0) && finalPosition > target;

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
