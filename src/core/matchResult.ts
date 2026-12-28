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

/**
 * The same for a race with chosen rivals. A game update between launch and result can take some of
 * them away: they may be in the result or not.
 */
export const matchGrid = (
  report: RaceReport,
  expected: {
    layoutId: number;
    carId: number;
    liveryId: number;
    rivals: number[];
    /** The rivals that must be there. */
    installed: number[];
  },
): Match => {
  const { liveryId, rivals, installed } = expected;
  return compare(
    report,
    expected,
    (liveries) =>
      new Set(liveries).size === liveries.length &&
      liveries.every((id) => id === liveryId || rivals.includes(id)) &&
      [liveryId, ...installed].every((id) => liveries.includes(id)),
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
