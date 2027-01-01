import type { RaceEntry, RaceReport } from "./raceReport";

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const pointsFor = (position: number | null): number =>
  position === null ? 0 : (POINTS[position - 1] ?? 0);

/** A car is classified when it completed at least this share of the winner's laps. */
const CLASSIFIED_SHARE = 0.75;

export type Standing = {
  liveryId: number;
  points: number;
  /** One item per race, null when not classified. */
  positions: (number | null)[];
};

/** The player's own entry: another car can have the same livery. */
export const playerOf = (
  { entries }: RaceReport,
  playerLiveryId: number,
): RaceEntry | undefined => {
  const own = entries.filter((entry) => entry.liveryId === playerLiveryId);
  return own.find((entry) => entry.userId !== undefined) ?? own[0];
};

export const isClassified = (
  report: RaceReport,
  entry: RaceEntry,
  playerLiveryId: number,
): boolean =>
  entry.laps > 0 &&
  entry.laps >= (report.entries[0]?.laps ?? 0) * CLASSIFIED_SHARE &&
  // The game gives a time to a player who takes the flag, even a lap down
  !(
    entry.raceTimeMs === undefined && entry === playerOf(report, playerLiveryId)
  );

/** Livery → finishing position. Cars that are not classified are left out. */
export const classify = (
  report: RaceReport,
  playerLiveryId: number,
): Map<number, number> => {
  const player = playerOf(report, playerLiveryId);
  const positions = new Map<number, number>();
  report.entries.forEach((entry, index) => {
    // With more cars than liveries some appear twice: the best one counts, or the player's
    const isExtra =
      positions.has(entry.liveryId) ||
      (entry.liveryId === playerLiveryId && entry !== player);
    if (!isExtra && isClassified(report, entry, playerLiveryId))
      positions.set(entry.liveryId, index + 1);
  });
  return positions;
};

const countOf = (positions: (number | null)[], position: number): number =>
  positions.filter((value) => value === position).length;

/** Championship order: points, then most wins, most second places and so on. */
export const computeStandings = (
  races: RaceReport[],
  playerLiveryId: number,
): Standing[] => {
  const results = races.map((race) => classify(race, playerLiveryId));
  const liveries = new Set([
    playerLiveryId,
    ...races.flatMap((race) => race.entries.map((entry) => entry.liveryId)),
  ]);
  const lastPosition = Math.max(0, ...races.map((race) => race.entries.length));

  return [...liveries]
    .map((liveryId) => {
      const positions = results.map((result) => result.get(liveryId) ?? null);
      const points = positions.reduce<number>(
        (total, position) => total + pointsFor(position),
        0,
      );
      return { liveryId, points, positions };
    })
    .sort((a, b) => {
      if (a.points !== b.points) return b.points - a.points;
      for (let position = 1; position <= lastPosition; position++) {
        const difference =
          countOf(b.positions, position) - countOf(a.positions, position);
        if (difference) return difference;
      }
      return 0;
    });
};
