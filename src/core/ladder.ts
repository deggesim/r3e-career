import { clamp, SEAT_PRICE } from "./rules";
import type { Level } from "./series";

export type Band = "weak" | "middle" | "strong";

/** `money` multiplies salary, prize, repairs and seat prices. */
export const LEVELS: Record<
  Level,
  { opensAt: number; ceiling: number; money: number }
> = {
  1: { opensAt: 20, ceiling: 45, money: 1 },
  2: { opensAt: 30, ceiling: 55, money: 1.5 },
  3: { opensAt: 40, ceiling: 70, money: 2 },
  4: { opensAt: 55, ceiling: 85, money: 3 },
  5: { opensAt: 70, ceiling: 100, money: 4 },
};

/** Of the teams of each series. */
export const PRESTIGE = { min: 10, max: 95 } as const;

/** The first winter has no other kind of offer than one seat for each level 1 series. */
export const MAX_FIRST_OFFERS = 8;

/** Level 1 never closes. */
export const isOpen = (level: Level, reputation: number): boolean =>
  level === 1 || reputation >= LEVELS[level].opensAt;

/** A team wants the player when its prestige is not above this. */
export const reachOf = (level: Level, reputation: number): number =>
  35 + 2 * (reputation - LEVELS[level].opensAt);

/** How far above the reach a seat can be bought. */
export const PAID_REACH = 20;

export const bandOf = (prestige: number): Band => {
  if (prestige >= 70) return "strong";
  return prestige >= 40 ? "middle" : "weak";
};

const BANDS: Record<
  Band,
  { target: number; salary: number; repairShare: number }
> = {
  weak: { target: 16, salary: 1500, repairShare: 0.5 },
  middle: { target: 10, salary: 2500, repairShare: 0.3 },
  strong: { target: 5, salary: 4000, repairShare: 0.1 },
};

/** The targets are for 24 cars, the largest grid. */
export const targetOf = (band: Band, cars: number): number =>
  Math.round((BANDS[band].target * Math.min(cars, 24)) / 24);

/** Per race, multiplied by the level. Who buys the seat gets no salary. */
export const termsOf = ({
  band,
  level,
  price,
}: {
  band: Band;
  level: Level;
  price?: number;
}): { salary: number; repairShare: number } => ({
  salary: price === undefined ? BANDS[band].salary * LEVELS[level].money : 0,
  repairShare: BANDS[band].repairShare,
});

/** Only for a team above the reach. */
export const seatPriceOf = (
  level: Level,
  prestige: number,
  reputation: number,
): number =>
  SEAT_PRICE * (prestige - reachOf(level, reputation)) * LEVELS[level].money;

export const WITHDRAWAL_COST = 10;

/** What one championship is worth, before the average. */
export const reputationGain = (
  level: Level,
  change: number,
  reputation: number,
): number =>
  change < 0
    ? change
    : Math.max(0, Math.min(change, LEVELS[level].ceiling - reputation));

export const reputationAfter = (
  reputation: number,
  gains: number[],
): number => {
  if (gains.length === 0) return reputation;
  const average = gains.reduce((total, gain) => total + gain, 0) / gains.length;
  return clamp(reputation + Math.round(average), 0, 100);
};
