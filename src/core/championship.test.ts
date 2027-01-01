import { describe, expect, it } from "vitest";
import type { Career, Championship, Contract, Round, Year } from "./careerYear";
import {
  averagePlaceOf,
  balanceOf,
  debriefsOf,
  earningsOf,
  finalPositionOf,
  isAiTooStrong,
  isClosed,
  isTargetMet,
  lastRaceOf,
  nextRaceOf,
  reputationGainOf,
  sponsorStatusOf,
  standingsOf,
  targetBonusOf,
  trustOf,
  yearOf,
} from "./championship";
import type { Damage } from "./damage";
import { raceResult } from "./fixtures";
import type { SponsorGoal } from "./ladder";

const PLAYER = 16;
const OTHERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

/** The player in `position`, among 16 cars. */
const raced = (
  position: number,
  damage?: Damage,
  date = "2027-03-07",
): Round => ({
  layoutId: 200,
  date,
  status: "done",
  attempts: 1,
  report: raceResult(OTHERS.toSpliced(position - 1, 0, PLAYER), PLAYER),
  damage,
});

/** Not classified, although first when leaving. */
const left: Round = {
  ...raced(1),
  report: raceResult([PLAYER, ...OTHERS], PLAYER, {
    [PLAYER]: { raceTimeMs: undefined },
  }),
};

const scheduled = (date: string): Round => ({
  layoutId: 200,
  date,
  status: "scheduled",
  attempts: 0,
});

const championship = (
  rounds: Round[],
  contract: Partial<Contract> = {},
  changes: Partial<Championship> = {},
): Championship => ({
  seriesId: "clio-cup",
  contract: {
    teamName: "Team 4",
    liveryId: PLAYER,
    band: "weak",
    level: 1,
    target: 11,
    ...contract,
  },
  grid: [...OTHERS, PLAYER],
  rounds,
  ...changes,
});

const year = (
  championships: Championship[],
  changes: Partial<Year> = {},
): Year => ({
  number: 2027,
  phase: "racing",
  offers: [],
  championships,
  ...changes,
});

const career = (changes: Partial<Career> = {}): Career => ({
  schemaVersion: 3,
  createdAt: "2026-12-28T00:00:00.000Z",
  seed: "seed",
  driverName: "Driver",
  ownedCarIds: [],
  ownedTrackIds: [],
  raceMinutes: 20,
  reputation: 20,
  balance: 5000,
  prestige: {},
  year: year([]),
  history: [],
  messages: [],
  ...changes,
});

const scratched: Damage = {
  parts: { engine: 0.1, transmission: 0, aerodynamics: 0, suspension: 0 },
  hits: 1,
};

describe("the next race", () => {
  it("is found by date, whatever the championship", () => {
    const rounds = [scheduled("2027-03-07"), scheduled("2027-04-11")];
    const a = championship(rounds);
    const b = championship(
      [scheduled("2027-03-14")],
      {},
      { seriesId: "mazda-mx5-cup" },
    );
    const running = year([a, b]);
    const race = () => {
      const next = nextRaceOf(running);
      if (!next) return undefined;
      expect(next.round).toBe(next.championship.rounds[next.index]);
      const done = `${next.championship.seriesId} ${next.index}`;
      next.round.status = "done";
      return done;
    };
    expect([race(), race(), race(), race()]).toEqual([
      "clio-cup 0",
      "mazda-mx5-cup 0",
      "clio-cup 1",
      undefined,
    ]);
  });

  it("is still the one awaiting its result", () => {
    const awaiting: Round = {
      ...scheduled("2027-03-07"),
      status: "awaiting-result",
    };
    expect(nextRaceOf(year([championship([awaiting])]))?.round).toBe(awaiting);
  });
});

describe("the last race", () => {
  it("is the latest done, whatever the championship", () => {
    const a = championship([
      raced(1, undefined, "2027-03-07"),
      raced(2, undefined, "2027-04-11"),
    ]);
    const b = championship(
      [raced(3, undefined, "2027-03-14"), scheduled("2027-04-18")],
      {},
      { seriesId: "mazda-mx5-cup" },
    );
    expect(lastRaceOf(year([a, b]))).toEqual({
      championship: a,
      index: 1,
      round: a.rounds[1],
    });
    expect(lastRaceOf(year([]))).toBeUndefined();
  });
});

describe("the money of a championship", () => {
  it("multiplies salary, prize and repairs by the level", () => {
    const [debrief] = debriefsOf(
      championship([raced(2, scratched)], {
        band: "middle",
        level: 3,
        target: 7,
      }),
    );
    expect(debrief?.money).toEqual({
      salary: 5000,
      prize: 3600,
      repairs: { cost: 2000, paid: 600, hits: 1 },
      net: 8000,
    });
  });

  it("charges nothing when the damage was not read", () => {
    expect(debriefsOf(championship([raced(2)]))[0]?.money).toEqual({
      salary: 1500,
      prize: 1800,
      repairs: undefined,
      net: 3300,
    });
  });

  it("takes the price of the seat from the earnings", () => {
    // No salary for who buys the seat: 2500 of prize
    expect(earningsOf(championship([raced(1)], { price: 6000 }))).toBe(-3500);
  });

  it("adds the bonus of the team only at the end, when the target is met", () => {
    const bonusOf = (rounds: Round[], changes: Partial<Championship> = {}) => {
      const without = championship(rounds, {}, changes);
      const contract = { ...without.contract, targetBonus: 1500 };
      const gained = targetBonusOf({ ...without, contract });
      expect(earningsOf({ ...without, contract }) - earningsOf(without)).toBe(
        gained,
      );
      // A contract signed before the bonus existed
      expect(targetBonusOf(without)).toBe(0);
      return gained;
    };
    expect(bonusOf([raced(10), raced(12)])).toBe(1500);
    expect(bonusOf([raced(11), raced(12)])).toBe(0);
    expect(bonusOf([raced(1), scheduled("2027-04-11")])).toBe(0);
    expect(bonusOf([raced(1)], { withdrawn: true })).toBe(0);
  });

  it("counts today's money from every championship until the year is finished", () => {
    const championships = [
      championship([raced(1)]),
      championship([raced(2), scheduled("2027-04-11")]),
    ];
    expect(balanceOf(career({ year: year(championships) }))).toBe(
      5000 + 4000 + 3300,
    );
    expect(
      balanceOf(career({ year: year(championships, { phase: "finished" }) })),
    ).toBe(5000);
  });
});

describe("a championship", () => {
  it("follows trust and standings race after race", () => {
    const running = championship([
      raced(1),
      raced(14),
      scheduled("2027-04-11"),
    ]);
    expect(
      debriefsOf(running).map(({ position, trustChange, trust }) => [
        position,
        trustChange,
        trust,
      ]),
    ).toEqual([
      [1, 8, 58],
      [14, -3, 55],
    ]);
    expect(trustOf(running)).toBe(55);
    expect(standingsOf(running)).toHaveLength(16);
    expect(isClosed(running)).toBe(false);
  });

  it("pays the salary but costs trust when the player leaves the race", () => {
    expect(debriefsOf(championship([left]))).toEqual([
      {
        position: null,
        trustChange: -10,
        trust: 40,
        money: { salary: 1500, prize: 0, repairs: undefined, net: 1500 },
      },
    ]);
  });

  it("starts with the trust of a new contract and only the player", () => {
    const signed = championship([scheduled("2027-03-07")]);
    expect(trustOf(signed)).toBe(50);
    expect(standingsOf(signed).map(({ liveryId }) => liveryId)).toEqual([
      PLAYER,
    ]);
  });

  it("is closed with no round left, and places the player", () => {
    const closed = championship([raced(3)]);
    expect(isClosed(closed)).toBe(true);
    expect(finalPositionOf(closed)).toBe(3);
  });

  it("is closed by a withdrawal", () => {
    expect(isClosed(championship([], {}, { withdrawn: true }))).toBe(true);
  });
});

describe("the average place", () => {
  it("counts the raced rounds, not rounded", () => {
    const running = championship([
      raced(1),
      raced(4),
      raced(6),
      scheduled("2027-04-11"),
    ]);
    expect(averagePlaceOf(running)).toBeCloseTo(11 / 3);
  });

  it("counts the last place when the player is not classified", () => {
    expect(averagePlaceOf(championship([raced(4), left]))).toBe(10);
  });

  it("is the target before the first race", () => {
    expect(averagePlaceOf(championship([scheduled("2027-03-07")]))).toBe(11);
  });

  it("meets the target only if it is not above it, unrounded", () => {
    expect(isTargetMet(championship([raced(10), raced(12)]))).toBe(true);
    expect(isTargetMet(championship([raced(11), raced(11), raced(12)]))).toBe(
      false,
    );
  });
});

describe("the reputation of a championship", () => {
  it("asks 10 points for a withdrawal", () => {
    const left = championship([raced(1)], {}, { withdrawn: true });
    expect(reputationGainOf(left, 40)).toBe(-10);
  });

  it("gives 5 points at most to a level 1 champion with a reputation of 32", () => {
    expect(reputationGainOf(championship([raced(1)]), 32)).toBe(5);
  });

  it("comes from the average place, and the title from the standings", () => {
    // The best average, but driver 1 has more points: 43 against 40
    const second = championship([raced(1), raced(3)], { target: 4 });
    expect(finalPositionOf(second)).toBe(2);
    expect(reputationGainOf(second, 0)).toBe(4);
    const first = championship([raced(1), raced(2)], { target: 4 });
    expect(finalPositionOf(first)).toBe(1);
    expect(reputationGainOf(first, 0)).toBe(15);
  });

  it("takes points for a missed target, whatever the ceiling", () => {
    expect(reputationGainOf(championship([raced(14)]), 90)).toBe(-6);
  });
});

describe("an AI too strong", () => {
  it("leaves even the target of a weak team out of reach", () => {
    expect(isAiTooStrong(championship([raced(12)]))).toBe(true);
    expect(isAiTooStrong(championship([raced(11)]))).toBe(false);
    expect(isAiTooStrong(championship([raced(11), raced(12)]))).toBe(true);
  });

  it("says nothing about a harder target, a withdrawal or a running year", () => {
    expect(
      isAiTooStrong(championship([raced(12)], { band: "middle", target: 7 })),
    ).toBe(false);
    expect(
      isAiTooStrong(championship([raced(12)], {}, { withdrawn: true })),
    ).toBe(false);
    expect(
      isAiTooStrong(championship([raced(12), scheduled("2027-04-11")])),
    ).toBe(false);
  });
});

describe("a year of the career", () => {
  it("is the running one or a past one", () => {
    const past = year([], { number: 2026, phase: "finished" });
    const saved = career({ history: [past] });
    expect(yearOf(saved, 2027)).toBe(saved.year);
    expect(yearOf(saved, 2026)).toBe(past);
    expect(yearOf(saved, 2025)).toBeUndefined();
  });
});

describe("the sponsor", () => {
  const statusOf = (
    sponsor: SponsorGoal,
    rounds: Round[],
    changes: Partial<Championship> = {},
  ) => sponsorStatusOf(championship(rounds, {}, { sponsor, ...changes }));
  const times = (count: number, damage?: Damage) =>
    Array.from({ length: count }, () => raced(1, damage));

  it("does not exist unless it was signed", () => {
    expect(sponsorStatusOf(championship([raced(1)]))).toBeUndefined();
  });

  it("pays the advance while the championship runs", () => {
    const rounds = [left, scheduled("2027-04-11")];
    expect(statusOf("reliability", rounds)).toEqual({
      goal: "reliability",
      amount: 500,
      hits: 0,
      unclassified: 1,
      outcome: "running",
      settlement: 0,
    });
    const free = championship(rounds);
    expect(earningsOf({ ...free, sponsor: "reliability" })).toBe(
      earningsOf(free) + 500,
    );
  });

  it.each<[SponsorGoal, string, Round[], string, number]>([
    ["reliability", "two finishes", [raced(16), raced(16)], "met", 500],
    ["reliability", "a race left", [raced(1), left], "missed", -1000],
    ["clean", "4 hits", times(4, scratched), "met", 2000],
    ["clean", "5 hits", times(5, scratched), "missed", -4000],
    ["clean", "damage not read", times(8), "met", 2000],
    ["results", "the target", [raced(10), raced(12)], "met", 1000],
    ["results", "a worse average", [raced(11), raced(12)], "missed", -2000],
    ["podium", "a third place", [raced(3), raced(3)], "met", 6000],
    ["podium", "a fourth place", [raced(4), raced(4)], "missed", -12_000],
  ])("judges %s with %s", (goal, _, rounds, outcome, settlement) => {
    expect(statusOf(goal, rounds)).toMatchObject({ outcome, settlement });
    const free = championship(rounds);
    expect(earningsOf({ ...free, sponsor: goal }) - earningsOf(free)).toBe(
      statusOf(goal, rounds)!.amount + settlement,
    );
  });

  it("is missed by leaving halfway", () => {
    expect(statusOf("results", [raced(1)], { withdrawn: true })).toMatchObject({
      outcome: "missed",
      settlement: -2000,
    });
  });
});
