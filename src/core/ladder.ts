import { clamp, SEAT_PRICE } from "./rules";
import type { Level } from "./series";

export type Band = "weak" | "middle" | "strong";

/**
 * `slope`: how much the reach grows for each point of reputation. `money` multiplies salary,
 * prize, repairs and seat prices. Checked on simulated careers: `npm run game-check`.
 */
export const LEVELS: Record<
  Level,
  { opensAt: number; ceiling: number; slope: number; money: number }
> = {
  1: { opensAt: 20, ceiling: 37, slope: 2, money: 1 },
  2: { opensAt: 30, ceiling: 54, slope: 2, money: 1.5 },
  3: { opensAt: 38, ceiling: 60, slope: 2, money: 2 },
  4: { opensAt: 55, ceiling: 85, slope: 2, money: 3 },
  // From 35 when it opens to 95, the best team, at reputation 100
  5: { opensAt: 82, ceiling: 100, slope: 60 / 18, money: 4 },
};

/** Of the teams of each series. */
export const PRESTIGE = { min: 10, max: 95 } as const;

/** The first winter has no other kind of offer than one seat for each level 1 series. */
export const MAX_FIRST_OFFERS = 8;

/** Level 1 never closes. */
export const isOpen = (level: Level, reputation: number): boolean =>
  level === 1 || reputation >= LEVELS[level].opensAt;

/** Nobody pays this driver, and only one team asks for no money: see `drawWinter`. */
export const isUnknown = (reputation: number): boolean =>
  !isOpen(2, reputation);

/** A team wants the player when its prestige is not above this. */
export const reachOf = (level: Level, reputation: number): number => {
  const { opensAt, slope } = LEVELS[level];
  return Math.round(35 + slope * (reputation - opensAt));
};

/** How much less a team above level 1 wants the driver when it gets no money. */
const UNPAID_REACH = -40;

/**
 * Up to this prestige a team hires the driver and pays a salary. Above it, up to `reachOf`, the
 * driver pays for the seat. The ceilings make every way up cost money, except into level 3.
 */
export const freeReachOf = (level: Level, reputation: number): number =>
  reachOf(level, reputation) + (level === 1 ? 0 : UNPAID_REACH);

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

/** Whatever the team. */
export const ROOKIE_REPAIR_SHARE = 0.5;

/** Per race, multiplied by the level. Who buys the seat gets no salary, nor does a rookie. */
export const termsOf = ({
  band,
  level,
  price,
  rookie,
}: {
  band: Band;
  level: Level;
  price?: number;
  rookie?: true;
}): { salary: number; repairShare: number } => ({
  salary:
    price === undefined && !rookie
      ? BANDS[band].salary * LEVELS[level].money
      : 0,
  repairShare: rookie ? ROOKIE_REPAIR_SHARE : BANDS[band].repairShare,
});

/** Who pays whom: the offers show it with a badge. */
export const seatKindOf = ({
  price,
  rookie,
}: {
  price?: number;
  rookie?: true;
}): "salaried" | "paid" | "free" => {
  if (price !== undefined) return "paid";
  return rookie ? "free" : "salaried";
};

/** In hundreds. Undefined when the team hires the driver, as every team of level 1 does once it knows them. */
export const seatPriceOf = (
  level: Level,
  prestige: number,
  reputation: number,
): number | undefined => {
  const missing = prestige - freeReachOf(level, reputation);
  return level === 1 || missing <= 0
    ? undefined
    : Math.round((SEAT_PRICE * missing * LEVELS[level].money) / 100) * 100;
};

export const SPONSOR_GOALS = [
  "reliability",
  "clean",
  "results",
  "podium",
] as const;
export type SponsorGoal = (typeof SPONSOR_GOALS)[number];

export const isSponsorGoal = (value: unknown): value is SponsorGoal =>
  SPONSOR_GOALS.some((goal) => goal === value);

/** Strong teams have the hardest targets, so only that goal pays by band. The podium is the long shot. */
const SPONSOR_AMOUNTS: Record<SponsorGoal, Record<Band, number>> = {
  reliability: { weak: 500, middle: 500, strong: 500 },
  clean: { weak: 2000, middle: 2000, strong: 2000 },
  results: { weak: 1000, middle: 2500, strong: 4000 },
  podium: { weak: 6000, middle: 6000, strong: 6000 },
};

/** Paid when signing. A goal met pays it again, one missed costs it twice. */
export const sponsorAmountOf = (
  { band, level }: { band: Band; level: Level },
  goal: SponsorGoal,
): number => SPONSOR_AMOUNTS[goal][band] * LEVELS[level].money;

export const WITHDRAWAL_COST = 10;

/** Before the ceiling. The title is the first place in the standings. */
export const reputationChangeOf = (
  target: number,
  averagePlace: number,
  isChampion: boolean,
): number =>
  clamp(Math.round(2 * (target - averagePlace)), -10, 15) +
  (isChampion ? 10 : 0);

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
