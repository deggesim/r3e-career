import { describe, expect, it } from "vitest";
import { parseRaceReport } from "./raceReport";

// Same fields and same quirks as the files written by RaceRoom 0.9.9.43
const driver = (liveryId: number, place: number, changes: object = {}) => ({
  name: `Driver ${liveryId}`,
  userId: -1,
  carId: 14164,
  liveryId,
  totalLaps: 10,
  laps: [],
  bestLapTimeMs: 90_000,
  raceTimeMs: 900_000 + place * 1000,
  place,
  ...changes,
});

const parse = (...drivers: object[]) =>
  parseRaceReport(JSON.stringify({ event: { layoutId: 263 }, drivers }));
const liveries = (...drivers: object[]) =>
  parse(...drivers)?.entries.map((entry) => entry.liveryId);

describe("parseRaceReport", () => {
  it("keeps the game's order for lapped cars, which have no race time", () => {
    const lapped = { totalLaps: 9, raceTimeMs: -1 };
    const invalidLaps = {
      ...lapped,
      laps: [{ lapTimeMs: 91_000 }, { lapTimeMs: -1 }],
    };
    expect(
      liveries(
        driver(1, 4, invalidLaps),
        driver(2, 3, lapped),
        driver(3, 1),
        driver(4, 2),
      ),
    ).toEqual([3, 4, 2, 1]);
  });

  it("puts a car without a place last", () => {
    expect(liveries(driver(1, 0), driver(2, 2), driver(3, 1))).toEqual([
      3, 2, 1,
    ]);
  });

  it("reads a race that the player left", () => {
    const report = parse(
      driver(1, 2, {
        userId: 42,
        totalLaps: 0,
        raceTimeMs: -1,
        bestLapTimeMs: -1,
      }),
      driver(2, 1),
    );
    expect(report?.entries).toMatchObject([
      { liveryId: 2 },
      { liveryId: 1, laps: 0, raceTimeMs: undefined },
    ]);
  });

  it("reads the player's id and ignores the placeholder of the AI", () => {
    expect(
      parse(driver(1, 1, { userId: 42 }), driver(2, 2))?.entries.map(
        (entry) => entry.userId,
      ),
    ).toEqual([42, undefined]);
  });

  it("reads the qualifying times, -1 when there is none", () => {
    expect(
      parse(
        driver(1, 1, { qualTimeMs: 129_219 }),
        driver(2, 2, { qualTimeMs: -1 }),
      )?.entries.map((entry) => entry.qualifyingMs),
    ).toEqual([129_219, undefined]);
  });

  it("accepts a file that starts with a byte order mark", () => {
    expect(
      parseRaceReport(
        `\uFEFF${JSON.stringify({ event: { layoutId: 263 }, drivers: [driver(1, 1)] })}`,
      ),
    ).not.toBeNull();
  });

  it.each([
    "",
    "{",
    "{}",
    '{"event":{"layoutId":1}}',
    '{"event":{},"drivers":[]}',
  ])("refuses %j", (text) => {
    expect(parseRaceReport(text)).toBeNull();
  });
});
