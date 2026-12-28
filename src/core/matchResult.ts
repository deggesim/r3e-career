import type { RaceEntry, RaceReport } from "./raceReport";

export type Difference = "livery" | "grid";

type Match =
  | { kind: "match" }
  | { kind: "doubtful"; differences: Difference[] }
  | { kind: "unrelated" };

const humansIn = (report: RaceReport): RaceEntry[] =>
  report.entries.filter((entry) => entry.userId !== undefined);

/**
 * Tells whether a result file is the race the career is waiting for. A game update between launch
 * and result can take some of the rivals away: they may be in the result or not.
 */
export const matchResult = (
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
  const { layoutId, carId, liveryId, rivals, installed } = expected;
  const humans = humansIn(report);
  const player =
    humans[0] ?? report.entries.find((entry) => entry.liveryId === liveryId);
  const isMultiplayer = humans.length > 1;
  const isOtherCar = (player ?? report.entries[0])?.carId !== carId;
  if (isMultiplayer || isOtherCar || report.layoutId !== layoutId)
    return { kind: "unrelated" };

  const liveries = report.entries.map((entry) => entry.liveryId);
  const isGrid =
    new Set(liveries).size === liveries.length &&
    liveries.every((id) => id === liveryId || rivals.includes(id)) &&
    [liveryId, ...installed].every((id) => liveries.includes(id));
  const differences: Difference[] = [];
  if (player?.liveryId !== liveryId) differences.push("livery");
  if (!isGrid) differences.push("grid");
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
