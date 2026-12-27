import type { RaceReport } from "./raceReport";

const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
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

/** Livery → finishing position. Cars that are not classified are left out. */
export const classify = (
  { entries }: RaceReport,
  playerLiveryId: number,
): Map<number, number> => {
  const requiredLaps = (entries[0]?.laps ?? 0) * CLASSIFIED_SHARE;
  const own = entries.filter((entry) => entry.liveryId === playerLiveryId);
  const player = own.find((entry) => entry.userId !== undefined) ?? own[0];

  const positions = new Map<number, number>();
  entries.forEach((entry, index) => {
    const isClassified =
      entry.laps > 0 &&
      entry.laps >= requiredLaps &&
      // The game gives a time to a player who takes the flag, even a lap down
      !(entry === player && entry.raceTimeMs === undefined);
    // With more cars than liveries some appear twice: the best one counts, or the player's
    const isExtra =
      positions.has(entry.liveryId) ||
      (entry.liveryId === playerLiveryId && entry !== player);
    if (isClassified && !isExtra) positions.set(entry.liveryId, index + 1);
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
