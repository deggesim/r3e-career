import { describe, expect, it } from "vitest";
import { raceResult } from "./fixtures";
import { matchGrid, matchResult, seatPlayer } from "./matchResult";
import { CLIO_CUP } from "./series";

const expected = { layoutId: 200, carId: CLIO_CUP.carId, liveryId: 3, cars: 4 };

describe("matchResult", () => {
  it("accepts the race the career is waiting for", () => {
    expect(matchResult(raceResult([1, 2, 3, 4], 3), expected)).toEqual({
      kind: "match",
    });
  });

  it("finds the player by livery when the file has no user id", () => {
    expect(matchResult(raceResult([1, 2, 3, 4], 99), expected)).toEqual({
      kind: "match",
    });
  });

  it("asks when the player drove another livery or the grid is different", () => {
    expect(matchResult(raceResult([1, 2, 3, 4], 2), expected)).toEqual({
      kind: "doubtful",
      differences: ["livery"],
    });
    expect(matchResult(raceResult([1, 2, 3], 3), expected)).toEqual({
      kind: "doubtful",
      differences: ["grid"],
    });
    expect(matchResult(raceResult([1, 1, 3, 4], 3), expected)).toEqual({
      kind: "doubtful",
      differences: ["grid"],
    });
    expect(matchResult(raceResult([1, 2, 4], 99), expected)).toEqual({
      kind: "doubtful",
      differences: ["livery", "grid"],
    });
  });

  it("ignores other layouts, other cars and multiplayer races", () => {
    const race = raceResult([1, 2, 3, 4], 3);
    expect(matchResult({ ...race, layoutId: 201 }, expected).kind).toBe(
      "unrelated",
    );
    expect(
      matchResult(raceResult([1, 2, 3, 4], 3, { 3: { carId: 1 } }), expected)
        .kind,
    ).toBe("unrelated");
    expect(
      matchResult(raceResult([1, 2, 3, 4], 3, { 1: { userId: 7 } }), expected)
        .kind,
    ).toBe("unrelated");
    expect(matchResult({ ...race, entries: [] }, expected).kind).toBe(
      "unrelated",
    );
  });
});

describe("matchGrid", () => {
  const { layoutId, carId, liveryId } = expected;
  const grid = {
    layoutId,
    carId,
    liveryId,
    rivals: [1, 2, 4],
    installed: [1, 2, 4],
  };

  it("accepts the chosen rivals in any order", () => {
    for (const order of [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
    ])
      expect(matchGrid(raceResult(order, 3), grid)).toEqual({ kind: "match" });
  });

  it.each([
    ["a stranger", [1, 2, 3, 5]],
    ["a missing car", [1, 2, 3]],
    ["a car too many", [1, 2, 3, 4, 5]],
    ["a livery twice", [1, 1, 3, 4]],
    ["a livery twice and nobody missing", [1, 1, 2, 3, 4]],
  ])("doubts a grid with %s", (_case, order) => {
    expect(matchGrid(raceResult(order, 3), grid)).toEqual({
      kind: "doubtful",
      differences: ["grid"],
    });
  });

  it("does not mind a rival that has left the game", () => {
    const updated = { ...grid, installed: [1, 2] };
    for (const order of [
      [1, 2, 3],
      [1, 2, 3, 4],
    ])
      expect(matchGrid(raceResult(order, 3), updated).kind).toBe("match");
    for (const order of [
      [1, 3, 4],
      [1, 2, 3, 5],
      [1, 2, 3, 4, 4],
    ])
      expect(matchGrid(raceResult(order, 3), updated)).toEqual({
        kind: "doubtful",
        differences: ["grid"],
      });
  });

  it("asks when the player drove the livery of a rival", () => {
    expect(matchGrid(raceResult([1, 2, 3, 4], 2), grid)).toEqual({
      kind: "doubtful",
      differences: ["livery"],
    });
  });

  it("ignores another layout and another car", () => {
    const race = raceResult([1, 2, 3, 4], 3);
    for (const other of [{ layoutId: 201 }, { carId: 1 }])
      expect(matchGrid(race, { ...grid, ...other }).kind).toBe("unrelated");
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
