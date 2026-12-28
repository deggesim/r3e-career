import { describe, expect, it } from "vitest";
import { raceResult } from "./fixtures";
import { matchResult, seatPlayer } from "./matchResult";

const expected = {
  layoutId: 200,
  carId: 1000,
  liveryId: 3,
  rivals: [1, 2, 4],
  installed: [1, 2, 4],
};

describe("matchResult", () => {
  it("accepts the chosen rivals in any order", () => {
    for (const order of [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
    ])
      expect(matchResult(raceResult(order, 3), expected)).toEqual({
        kind: "match",
      });
  });

  it.each([
    ["a stranger", [1, 2, 3, 5]],
    ["a missing car", [1, 2, 3]],
    ["a car too many", [1, 2, 3, 4, 5]],
    ["a livery twice", [1, 1, 3, 4]],
    ["a livery twice and nobody missing", [1, 1, 2, 3, 4]],
  ])("doubts a grid with %s", (_case, order) => {
    expect(matchResult(raceResult(order, 3), expected)).toEqual({
      kind: "doubtful",
      differences: ["grid"],
    });
  });

  it("does not mind a rival that has left the game", () => {
    const updated = { ...expected, installed: [1, 2] };
    for (const order of [
      [1, 2, 3],
      [1, 2, 3, 4],
    ])
      expect(matchResult(raceResult(order, 3), updated).kind).toBe("match");
    for (const order of [
      [1, 3, 4],
      [1, 2, 3, 5],
      [1, 2, 3, 4, 4],
    ])
      expect(matchResult(raceResult(order, 3), updated)).toEqual({
        kind: "doubtful",
        differences: ["grid"],
      });
  });

  it("asks when the player drove the livery of a rival", () => {
    expect(matchResult(raceResult([1, 2, 3, 4], 2), expected)).toEqual({
      kind: "doubtful",
      differences: ["livery"],
    });
  });

  it("finds the player by livery when the file has no user id", () => {
    expect(matchResult(raceResult([1, 2, 3, 4], 99), expected)).toEqual({
      kind: "match",
    });
    expect(matchResult(raceResult([1, 2, 4], 99), expected)).toEqual({
      kind: "doubtful",
      differences: ["livery", "grid"],
    });
  });

  it("ignores multiplayer races and files without cars", () => {
    const race = raceResult([1, 2, 3, 4], 3, { 1: { userId: 7 } });
    expect(matchResult(race, expected).kind).toBe("unrelated");
    expect(matchResult({ ...race, entries: [] }, expected).kind).toBe(
      "unrelated",
    );
  });

  it("ignores another layout and another car", () => {
    const race = raceResult([1, 2, 3, 4], 3);
    for (const other of [{ layoutId: 201 }, { carId: 1 }])
      expect(matchResult(race, { ...expected, ...other }).kind).toBe(
        "unrelated",
      );
  });
});

describe("seatPlayer", () => {
  it("swaps the player with the AI driver who had their seat", () => {
    const seated = seatPlayer(raceResult([1, 2, 3, 4], 2), 3);
    expect(
      seated.entries.map(({ liveryId, userId }) => [liveryId, userId]),
    ).toEqual([
      [1, undefined],
      [3, 42],
      [2, undefined],
      [4, undefined],
    ]);
  });

  it("leaves a normal result alone", () => {
    const report = raceResult([1, 2, 3, 4], 3);
    expect(seatPlayer(report, 3)).toBe(report);
  });
});
