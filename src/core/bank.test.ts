import { describe, expect, it } from "vitest";
import { bankStatusOf, closeYear, covers, interestOf } from "./bank";
import { applyCareerEvent, startCareer } from "./careerEngine";
import type { Career, CareerEvent } from "./careerYear";
import { nextRaceOf } from "./championship";
import type { Damage } from "./damage";
import { careerCatalog, raceResult } from "./fixtures";
import { LOANS } from "./rules";

const [SMALL, MIDDLE, LARGE] = LOANS as [
  (typeof LOANS)[number],
  (typeof LOANS)[number],
  (typeof LOANS)[number],
];

const play = (career: Career, ...events: CareerEvent[]): Career =>
  events.reduce(
    (current, event) => applyCareerEvent(current, event, careerCatalog),
    career,
  );

/** In the free seat, ready for the first race. */
const started = (changes: Partial<Career> = {}): Career => {
  const career = startCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada Berg",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  const { seriesId, contract } = career.year.offers.find(
    (offer) => offer.contract.price === undefined,
  )!;
  return {
    ...play(
      career,
      {
        type: "contracts-signed",
        seats: [{ seriesId, liveryId: contract.liveryId }],
      },
      { type: "ai-level-set", seriesId, level: 95 },
    ),
    ...changes,
  };
};

const launch = (career: Career): CareerEvent => {
  const { championship, index } = nextRaceOf(career.year)!;
  return {
    type: "race-launched",
    seriesId: championship.seriesId,
    round: index,
    atMs: 1,
  };
};

/** Last of all, so no prize. The driver pays half of these euros. */
const raceWith = (career: Career, repairs: number): Career => {
  const { championship, index } = nextRaceOf(career.year)!;
  const { seriesId, contract, grid } = championship;
  const damage: Damage = {
    parts: {
      engine: repairs / 10_000,
      transmission: 0,
      aerodynamics: 0,
      suspension: 0,
    },
    hits: 1,
  };
  return play(career, launch(career), {
    type: "result-accepted",
    seriesId,
    round: index,
    report: raceResult(
      [...grid.filter((id) => id !== contract.liveryId), contract.liveryId],
      contract.liveryId,
    ),
    damage,
  });
};

const finish = (career: Career): Career => {
  let current = career;
  while (current.year.phase === "racing") current = raceWith(current, 0);
  return current;
};

const take = (amount: number): CareerEvent => ({ type: "loan-taken", amount });

describe("the bank", () => {
  it("lends more at a higher rate", () => {
    expect(LOANS.map((loan) => [loan.amount, interestOf(loan)])).toEqual([
      [5000, 250],
      [10_000, 1000],
      [20_000, 3000],
    ]);
  });

  it("waits for the driver who is below zero, whom a loan can still save", () => {
    const status = (balance: number, loan?: Career["loan"]) =>
      bankStatusOf(started({ balance, loan }));
    expect([0, -1, -20_000, -20_001].map((each) => status(each))).toEqual([
      undefined,
      "loan-needed",
      "loan-needed",
      "bankrupt",
    ]);
    expect(status(0, SMALL)).toBeUndefined();
    expect(status(-1, SMALL)).toBe("bankrupt");
  });

  it("gives only a loan that covers what is missing", () => {
    expect(LOANS.map((loan) => covers(loan, -5000))).toEqual([
      true,
      true,
      true,
    ]);
    expect(LOANS.map((loan) => covers(loan, -5001))).toEqual([
      false,
      true,
      true,
    ]);
  });
});

describe("a loan", () => {
  // 5,000 less half of 13,000
  const broke = raceWith(started(), 13_000);

  it("is asked before the next race, and puts its money in the balance", () => {
    expect(broke.balance).toBe(5000);
    expect(bankStatusOf(broke)).toBe("loan-needed");
    expect(() => play(broke, launch(broke))).toThrow("needs a loan");
    const saved = play(broke, take(MIDDLE.amount));
    expect(saved).toMatchObject({ loan: MIDDLE, balance: 15_000 });
    expect(bankStatusOf(saved)).toBeUndefined();
    expect(play(saved, launch(saved)).year.phase).toBe("racing");
  });

  it("is refused without need, of another amount, too small, or next to another one", () => {
    const poorer = raceWith(started(), 20_100);
    for (const [career, amount] of [
      [started(), 5000],
      [broke, 7000],
      [poorer, 5000],
      [started({ loan: SMALL, balance: -1 }), 10_000],
    ] as const)
      expect(() => play(career, take(amount))).toThrow("Illegal career event");
  });

  it("costs its interest at the end of the year, and goes back when the balance covers it", () => {
    const rich = finish(started({ loan: MIDDLE, balance: 11_000 }));
    expect(rich.loan).toBeUndefined();
    expect(rich.balance).toBe(0);
    expect(rich.year.result).toMatchObject({ interest: 1000, repaid: 10_000 });

    const poor = finish(started({ loan: MIDDLE, balance: 10_999 }));
    expect(poor.loan).toEqual(MIDDLE);
    expect(poor.balance).toBe(9999);
    expect(poor.year.result).toMatchObject({ interest: 1000 });
    expect(poor.year.result).not.toHaveProperty("repaid");
    // The save file loses nothing
    expect(JSON.parse(JSON.stringify(rich))).toEqual(rich);
  });

  it("keeps the rate it had", () => {
    expect(closeYear(5000, { amount: 10_000, rate: 0.2 })).toMatchObject({
      balance: 3000,
      interest: 2000,
    });
  });
});

describe("the end of a year below zero", () => {
  it("keeps the debt, and asks for a loan before the next year", () => {
    let career = started({ balance: 3000 });
    while (nextRaceOf(career.year)!.index < 7) career = raceWith(career, 0);
    const ended = raceWith(career, 12_000);
    expect(ended.year.phase).toBe("finished");
    expect(ended.balance).toBe(-3000);
    expect(() => play(ended, { type: "next-year-started" })).toThrow(
      "needs a loan",
    );
    const next = play(ended, take(SMALL.amount), { type: "next-year-started" });
    expect(next).toMatchObject({
      loan: SMALL,
      balance: 2000,
      year: { number: 2027, phase: "offers" },
    });
  });
});

describe("bankruptcy", () => {
  it("comes from a second fall below zero, or from an interest that cannot be paid", () => {
    const again = raceWith(started({ loan: SMALL, balance: 1000 }), 2002);
    expect(bankStatusOf(again)).toBe("bankrupt");
    const unpaid = finish(started({ loan: LARGE, balance: 2999 }));
    expect(unpaid.balance).toBe(-1);
    expect(bankStatusOf(unpaid)).toBe("bankrupt");
  });

  it("ends the career: only the mail can still be read", () => {
    const over = raceWith(started({ loan: SMALL, balance: 1000 }), 4000);
    const { seriesId } = over.year.championships[0]!;
    const { ownedCarIds, ownedTrackIds } = over;
    for (const event of [
      launch(over),
      take(20_000),
      { type: "championship-withdrawn", seriesId },
      { type: "ai-level-set", seriesId, level: 90 },
      { type: "ownership-changed", ownedCarIds, ownedTrackIds },
    ] satisfies CareerEvent[])
      expect(() => play(over, event)).toThrow("bankrupt");
    expect(
      play(over, { type: "all-messages-read" }).messages.every(
        ({ read }) => read,
      ),
    ).toBe(true);
  });
});
