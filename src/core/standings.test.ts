import { describe, expect, it } from "vitest";
import { raceResult } from "./fixtures";
import { classify, computeStandings } from "./standings";

describe("classify", () => {
  it("leaves out cars with less than 75% of the winner's laps", () => {
    const report = raceResult([1, 2, 3], 9, {
      2: { laps: 8, raceTimeMs: undefined },
      3: { laps: 7 },
    });
    expect([...classify(report, 9)]).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it("does not classify a player without a race time, however late they left", () => {
    // A timed race: the game makes up the times of the others
    const left = { laps: 9, raceTimeMs: undefined };
    const report = raceResult([1, 2, 3], 3, { 3: left });
    expect([...classify(report, 3).keys()]).toEqual([1, 2]);
    // The same car, driven by the AI, was only lapped
    const lapped = raceResult([1, 2, 3], 1, { 3: left });
    expect([...classify(lapped, 1).keys()]).toEqual([1, 2, 3]);
  });

  it("classifies a player who finished a lap down", () => {
    const report = raceResult([1, 2, 3], 3, { 3: { laps: 9 } });
    expect(classify(report, 3).get(3)).toBe(3);
  });

  it("counts a livery that appears twice once: its best car, or the player's", () => {
    const report = raceResult([1, 2, 1, 2], 9);
    report.entries[3]!.userId = 42;
    expect([...classify(report, 2)]).toEqual([
      [1, 1],
      [2, 4],
    ]);
  });
});

describe("computeStandings", () => {
  it("adds up points for the first ten", () => {
    const order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const standings = computeStandings([raceResult(order, 1)], 1);
    expect(standings.map(({ points }) => points)).toEqual([
      25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0,
    ]);
  });

  // The player is listed first when nothing breaks the tie, so here it is always the one behind
  it.each([
    ["wins", [1, 2], [3, 4, 2, 5, 6, 1], 33],
    ["second places", [9, 1, 8, 7, 2], [9, 8, 7, 6, 2, 5, 4, 3, 1], 20],
    [
      "places outside the points",
      [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 1, 2],
      [],
      0,
    ],
  ])("breaks a tie with the most %s", (_, first, second, points) => {
    const standings = computeStandings(
      [raceResult(first, 2), raceResult(second, 2)],
      2,
    );
    const tied = standings.filter(
      ({ liveryId }) => liveryId === 1 || liveryId === 2,
    );
    expect(
      tied.map((standing) => [standing.liveryId, standing.points]),
    ).toEqual([
      [1, points],
      [2, points],
    ]);
  });

  it("lists the player even without results", () => {
    expect(computeStandings([], 7)).toEqual([
      { liveryId: 7, points: 0, positions: [] },
    ]);
    expect(computeStandings([raceResult([1], 1)], 7).at(-1)).toEqual({
      liveryId: 7,
      points: 0,
      positions: [null],
    });
  });
});
