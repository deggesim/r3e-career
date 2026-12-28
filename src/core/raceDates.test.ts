import { describe, expect, it } from "vitest";
import { datesByTurn, firstYearOf } from "./raceDates";

describe("firstYearOf", () => {
  it("starts in the same year before March, otherwise in the next", () => {
    expect(firstYearOf("2027-02-28T23:00:00.000Z")).toBe(2027);
    expect(firstYearOf("2027-03-01T00:00:00.000Z")).toBe(2028);
    expect(firstYearOf("2026-12-27T20:00:00.000Z")).toBe(2027);
  });
});

describe("datesByTurn", () => {
  it("gives each turn 8 Sundays from March to October, none shared", () => {
    for (let year = 2027; year < 2047; year++) {
      const turns = datesByTurn(year, "seed");
      const all = turns.flat();
      expect(turns.map((dates) => dates.length)).toEqual([8, 8, 8, 8]);
      expect(new Set(all).size).toBe(32);
      for (const dates of turns) expect(dates).toEqual(dates.toSorted());
      for (const date of all) {
        expect(new Date(`${date}T00:00:00Z`).getUTCDay()).toBe(0);
        expect(date >= `${year}-03-01` && date <= `${year}-10-31`).toBe(true);
      }
    }
  });

  it("races once in every block of four weeks", () => {
    const sundays = Array.from({ length: 32 }, (_, week) =>
      new Date(Date.UTC(2027, 2, 7 + 7 * week)).toISOString().slice(0, 10),
    );
    for (const dates of datesByTurn(2027, "seed")) {
      dates.forEach((date, round) => {
        expect(sundays.slice(4 * round, 4 * round + 4)).toContain(date);
      });
    }
  });

  it("changes with the seed and the year", () => {
    // the Sunday of each round counted from the first one, so years compare
    const weeks = (year: number, seed: string) => {
      const turns = datesByTurn(year, seed);
      const first = Math.min(...turns.flat().map((date) => Date.parse(date)));
      return turns.map((dates) =>
        dates.map((date) => (Date.parse(date) - first) / 604_800_000),
      );
    };
    expect(weeks(2027, "seed")).toEqual(weeks(2027, "seed"));
    expect(weeks(2027, "other")).not.toEqual(weeks(2027, "seed"));
    expect(weeks(2028, "seed")).not.toEqual(weeks(2027, "seed"));
  });
});
