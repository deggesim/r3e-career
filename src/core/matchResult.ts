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

/** `isGrid` tells whether these liveries, one for each car, are the grid of the race. */
const compare = (
  report: RaceReport,
  expected: { layoutId: number; carId: number; liveryId: number },
  isGrid: (liveries: number[]) => boolean,
): Match => {
  const humans = humansIn(report);
  const player =
    humans[0] ??
    report.entries.find((entry) => entry.liveryId === expected.liveryId);
  const isMultiplayer = humans.length > 1;
  const isOtherCar = (player ?? report.entries[0])?.carId !== expected.carId;
  if (isMultiplayer || isOtherCar || report.layoutId !== expected.layoutId)
    return { kind: "unrelated" };

  const differences: Difference[] = [];
  if (player?.liveryId !== expected.liveryId) differences.push("livery");
  if (!isGrid(report.entries.map((entry) => entry.liveryId)))
    differences.push("grid");
  return differences.length > 0
    ? { kind: "doubtful", differences }
    : { kind: "match" };
};

/** Tells whether a result file is the race the career is waiting for. */
export const matchResult = (
  report: RaceReport,
  expected: ExpectedRace,
): Match =>
  compare(
    report,
    expected,
    (liveries) =>
      liveries.length === expected.cars &&
      new Set(liveries).size === expected.cars,
  );

/** The same for a race with chosen rivals: the grid must hold exactly those and the player. */
export const matchGrid = (
  report: RaceReport,
  expected: {
    layoutId: number;
    carId: number;
    liveryId: number;
    rivals: number[];
  },
): Match => {
  const grid = [expected.liveryId, ...expected.rivals];
  return compare(
    report,
    expected,
    (liveries) =>
      liveries.length === grid.length &&
      grid.every((liveryId) => liveries.includes(liveryId)),
  );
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
