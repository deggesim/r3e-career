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
 * From the first lap on, leaving counts as not classified.
 *
 * `abandoned` says nothing here: in a timed race the game invents the times of the others.
 */
export const isFalseStart = (
  { entries }: RaceReport,
  playerLiveryId: number,
): boolean =>
  entries.some(
    (entry) => entry.liveryId === playerLiveryId && entry.laps === 0,
  );
