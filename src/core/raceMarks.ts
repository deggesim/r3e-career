import type { RaceEntry, RaceReport } from "./raceReport";
import { isClassified, playerOf } from "./standings";

/** One car in a table of a race. The leader has a time, the others a gap to it or the laps they lost. */
export type RaceMark = {
  entry: RaceEntry;
  isPlayer: boolean;
  isClassified: boolean;
  timeMs?: number;
  gapMs?: number;
  lapsDown?: number;
};

const markerFor = (report: RaceReport, playerLiveryId: number) => {
  const player = playerOf(report, playerLiveryId);
  return (
    entry: RaceEntry,
    index: number,
    timeMs: number | undefined,
    leaderMs: number | undefined,
  ): RaceMark => ({
    entry,
    isPlayer: entry === player,
    isClassified: isClassified(report, entry, playerLiveryId),
    ...(index === 0
      ? { timeMs }
      : timeMs !== undefined &&
        leaderMs !== undefined && { gapMs: timeMs - leaderMs }),
  });
};

/** The finish, in the order of the game. */
export const resultMarks = (
  report: RaceReport,
  playerLiveryId: number,
): RaceMark[] => {
  const mark = markerFor(report, playerLiveryId);
  const [winner] = report.entries;
  return report.entries.map((entry, index) => {
    const lapsDown = winner!.laps - entry.laps;
    return lapsDown > 0
      ? { ...mark(entry, index, undefined, undefined), lapsDown }
      : mark(entry, index, entry.raceTimeMs, winner!.raceTimeMs);
  });
};

/** The best laps of the race or of qualifying, fastest first. A car without one is left out. */
export const fastestMarks = (
  report: RaceReport,
  playerLiveryId: number,
  time: "bestLapMs" | "qualifyingMs",
): RaceMark[] => {
  const mark = markerFor(report, playerLiveryId);
  const timed = report.entries
    .filter((entry) => entry[time] !== undefined)
    .sort((a, b) => a[time]! - b[time]!);
  return timed.map((entry, index) =>
    mark(entry, index, entry[time], timed[0]![time]),
  );
};
