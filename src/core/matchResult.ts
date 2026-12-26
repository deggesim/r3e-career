import type { RaceEntry, RaceReport } from "./raceReport";

export type ExpectedRace = {
  layoutId: number;
  carId: number;
  liveryId: number;
  /** Cars on the grid, the player included. */
  cars: number;
};

export type Difference = "livery" | "grid";

export type Match =
  | { kind: "match" }
  | { kind: "doubtful"; differences: Difference[] }
  | { kind: "unrelated" };

const humansIn = (report: RaceReport): RaceEntry[] =>
  report.entries.filter((entry) => entry.userId !== undefined);

/** Tells whether a result file is the race the career is waiting for. */
export const matchResult = (
  report: RaceReport,
  expected: ExpectedRace,
): Match => {
  const humans = humansIn(report);
  const player =
    humans[0] ??
    report.entries.find((entry) => entry.liveryId === expected.liveryId);
  const isMultiplayer = humans.length > 1;
  const isOtherCar = (player ?? report.entries[0])?.carId !== expected.carId;
  if (isMultiplayer || isOtherCar || report.layoutId !== expected.layoutId)
    return { kind: "unrelated" };

  const liveries = new Set(report.entries.map((entry) => entry.liveryId));
  const differences: Difference[] = [];
  if (player?.liveryId !== expected.liveryId) differences.push("livery");
  if (
    report.entries.length !== expected.cars ||
    liveries.size !== expected.cars
  )
    differences.push("grid");
  return differences.length > 0
    ? { kind: "doubtful", differences }
    : { kind: "match" };
};

/**
 * Puts the player in the contract's car. When they drove another livery and still want the
 * result to count, they swap liveries with the AI driver who had their seat.
 */
export const seatPlayer = (
  report: RaceReport,
  liveryId: number,
): RaceReport => {
  const [player] = humansIn(report);
  if (!player || player.liveryId === liveryId) return report;
  const swapped: Record<number, number> = {
    [player.liveryId]: liveryId,
    [liveryId]: player.liveryId,
  };
  return {
    ...report,
    entries: report.entries.map((entry) => ({
      ...entry,
      liveryId: swapped[entry.liveryId] ?? entry.liveryId,
    })),
  };
};
