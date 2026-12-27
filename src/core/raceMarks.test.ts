import { describe, expect, it } from "vitest";
import { raceResult } from "./fixtures";
import { fastestMarks, resultMarks, type RaceMark } from "./raceMarks";

const short = ({ entry, isPlayer, isClassified, ...times }: RaceMark) => ({
  livery: entry.liveryId,
  ...(isPlayer && { isPlayer }),
  ...(!isClassified && { isClassified }),
  ...Object.fromEntries(
    Object.entries(times).filter(([, value]) => value !== undefined),
  ),
});

describe("resultMarks", () => {
  it("gives the winner's time and the gaps, in the order of the game", () => {
    const report = raceResult([3, 1, 2], 1);
    expect(resultMarks(report, 1).map(short)).toEqual([
      { livery: 3, timeMs: 900_000 },
      { livery: 1, isPlayer: true, gapMs: 1000 },
      { livery: 2, gapMs: 2000 },
    ]);
  });

  it("counts the laps of a lapped car, even one with a race time", () => {
    const report = raceResult([1, 2, 3], 3, {
      2: { laps: 9, raceTimeMs: undefined },
      3: { laps: 8 },
    });
    expect(resultMarks(report, 3).map(short)).toEqual([
      { livery: 1, timeMs: 900_000 },
      { livery: 2, lapsDown: 1 },
      { livery: 3, isPlayer: true, lapsDown: 2 },
    ]);
  });

  it("does not classify a player who left, nor a car with too few laps", () => {
    const report = raceResult([1, 2, 3], 2, {
      2: { laps: 9, raceTimeMs: undefined },
      3: { laps: 7 },
    });
    expect(
      resultMarks(report, 2).map(({ isClassified }) => isClassified),
    ).toEqual([true, false, false]);
  });

  it("has neither gap nor laps for a car still running at the end", () => {
    const report = raceResult([1, 2], 1, { 2: { raceTimeMs: undefined } });
    expect(short(resultMarks(report, 1)[1]!)).toEqual({ livery: 2 });
  });
});

describe("fastestMarks", () => {
  it("sorts by time and leaves out the cars without one", () => {
    const report = raceResult([1, 2, 3], 1, {
      1: { qualifyingMs: 91_000, bestLapMs: 90_500 },
      2: { qualifyingMs: undefined, bestLapMs: 90_100 },
      3: { qualifyingMs: 90_000, bestLapMs: undefined },
    });
    expect(fastestMarks(report, 1, "qualifyingMs").map(short)).toEqual([
      { livery: 3, timeMs: 90_000 },
      { livery: 1, isPlayer: true, gapMs: 1000 },
    ]);
    expect(fastestMarks(report, 1, "bestLapMs").map(short)).toEqual([
      { livery: 2, timeMs: 90_100 },
      { livery: 1, isPlayer: true, gapMs: 400 },
    ]);
  });
});
