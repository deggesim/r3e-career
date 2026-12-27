import { describe, expect, it } from "vitest";
import type { CareerFile, Contract, Round, Season } from "./career";
import type { Damage } from "./damage";
import { createCareer } from "./engine";
import { raceResult, testCatalog } from "./fixtures";
import { balanceOf, debriefsOf, earningsOf } from "./season";

const PLAYER = 12;
const OTHERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** The player in `position`, among 12 cars. */
const round = (position: number, damage?: Damage, left = false): Round => ({
  layoutId: 200,
  status: "done",
  attempts: 1,
  report: raceResult(
    OTHERS.toSpliced(position - 1, 0, PLAYER),
    PLAYER,
    left ? { [PLAYER]: { raceTimeMs: undefined } } : {},
  ),
  damage,
});

const season = (rounds: Round[], changes: Partial<Contract> = {}): Season => ({
  number: 1,
  phase: "racing",
  offers: [],
  contract: { teamName: "Team 4", liveryId: PLAYER, target: 16, ...changes },
  aiLevel: 95,
  rounds,
});

const intact: Damage = {
  parts: { engine: 0, transmission: 0, aerodynamics: 0, suspension: 0 },
  hits: 0,
};
/** The hit recorded on 27 December 2026: 5,019 of repairs. */
const crashed: Damage = {
  parts: {
    engine: 0.2832,
    transmission: 0.0374,
    aerodynamics: 1,
    suspension: 0,
  },
  hits: 1,
};

const moneyOf = (...args: Parameters<typeof round>) =>
  debriefsOf(season([round(...args)]))[0]?.money;

describe("the money of a race", () => {
  it("is salary and prize for a clean win", () => {
    expect(moneyOf(1, intact)).toEqual({
      salary: 1500,
      prize: 2500,
      repairs: { cost: 0, paid: 0, hits: 0 },
      net: 4000,
    });
  });

  it("takes the player's share of the repairs", () => {
    expect(moneyOf(11, crashed)).toEqual({
      salary: 1500,
      prize: 0,
      repairs: { cost: 5019, paid: 2510, hits: 1 },
      net: -1010,
    });
  });

  it("charges nothing when the damage was not read", () => {
    expect(moneyOf(2)).toEqual({
      salary: 1500,
      prize: 1800,
      repairs: undefined,
      net: 3300,
    });
  });

  it("pays the salary, without a prize, to a driver who left", () => {
    expect(moneyOf(12, intact, true)).toMatchObject({ salary: 1500, prize: 0 });
  });

  it("belongs to its own round, whatever was read in the others", () => {
    const debriefs = debriefsOf(season([round(1), round(11, crashed)]));
    expect(debriefs.map(({ money }) => money.net)).toEqual([4000, -1010]);
  });
});

describe("the balance", () => {
  const career = (current: Season, balance: number): CareerFile => ({
    ...createCareer(
      {
        createdAt: "2026-12-26T06:00:00.000Z",
        seed: "seed",
        driverName: "Ada Berg",
        seriesId: "clio-cup",
        ownedTrackIds: testCatalog.tracks.map(({ id }) => id),
        raceMinutes: 20,
      },
      testCatalog,
    ),
    season: current,
    balance,
  });

  it("follows the races of the season", () => {
    const current = season([round(1, intact), round(11, crashed)]);
    expect(earningsOf(current)).toBe(2990);
    expect(balanceOf(career(current, 5000))).toBe(7990);
  });

  it("loses the price of a paid seat, which has no salary", () => {
    const signed = season([], { price: 9000 });
    expect(balanceOf(career(signed, 10_000))).toBe(1000);
    const raced = season([round(1, intact)], { price: 9000 });
    expect(balanceOf(career(raced, 10_000))).toBe(3500);
  });

  it("does not count a finished season twice", () => {
    const finished: Season = { ...season([round(1)]), phase: "finished" };
    expect(balanceOf(career(finished, 9000))).toBe(9000);
  });
});
