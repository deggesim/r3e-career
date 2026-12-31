import { describe, expect, it } from "vitest";
import {
  bankStatusOf,
  covers,
  instalmentOf,
  interestOf,
  leftOf,
  payoffOf,
} from "./bank";
import { applyCareerEvent, startCareer } from "./careerEngine";
import type { Career, CareerEvent } from "./careerYear";
import { balanceOf, earningsOf, nextRaceOf } from "./championship";
import type { Damage } from "./damage";
import { careerCatalog, raceResult } from "./fixtures";
import { LOANS } from "./rules";

const [SMALL, MIDDLE] = LOANS as [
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

const datesOf = ({ year }: Career) =>
  year.championships[0]!.rounds.map(({ date }) => date);

const take = (amount: number): CareerEvent => ({ type: "loan-taken", amount });

/** Taken now. */
const taken = (loan: (typeof LOANS)[number], paid = 0) => ({ ...loan, paid });

describe("the bank", () => {
  it("lends more, for longer, at a higher price", () => {
    expect(
      LOANS.map((loan) => [
        loan.amount,
        interestOf(loan),
        loan.races,
        instalmentOf(taken(loan)),
      ]),
    ).toEqual([
      [5000, 250, 8, 657],
      [10_000, 1000, 16, 688],
      [20_000, 3000, 24, 959],
    ]);
  });

  it("gets back exactly the loan and its interest", () => {
    for (const loan of LOANS) {
      let total = 0;
      for (let paid = 0; paid < loan.races; paid++) {
        expect(leftOf(taken(loan, paid))).toBe(
          loan.amount + interestOf(loan) - total,
        );
        total += instalmentOf(taken(loan, paid));
      }
      expect(total).toBe(loan.amount + interestOf(loan));
    }
  });

  it("asks only for the capital still out of who pays it off", () => {
    expect([0, 4, 15].map((paid) => payoffOf(taken(MIDDLE, paid)))).toEqual([
      10_000, 7500, 625,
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
    expect(status(0, taken(SMALL))).toBeUndefined();
    expect(status(-1, taken(SMALL))).toBe("bankrupt");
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
    expect(LOANS.every((loan) => covers(loan, 500))).toBe(true);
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
    expect(saved).toMatchObject({ loan: taken(MIDDLE), balance: 15_000 });
    expect(bankStatusOf(saved)).toBeUndefined();
    expect(play(saved, launch(saved)).year.phase).toBe("racing");
  });

  it("pays for a seat that costs more than the balance", () => {
    const { year, ...rest } = started({ balance: 500 });
    const [first] = year.offers;
    const offer = {
      ...first!,
      contract: { ...first!.contract, price: 2500 },
    };
    const career: Career = {
      ...rest,
      year: { ...year, phase: "offers", offers: [offer], championships: [] },
    };
    const { seriesId, contract } = offer;
    const sign: CareerEvent = {
      type: "contracts-signed",
      seats: [{ seriesId, liveryId: contract.liveryId }],
    };
    expect(() => play(career, sign)).toThrow("too-expensive");
    const signed = play(career, take(SMALL.amount), sign);
    expect(signed.loan).toEqual(taken(SMALL));
    expect(balanceOf(signed)).toBe(500 + 5000 - 2500);
  });

  it("is refused of another amount, too small, or next to another one", () => {
    const poorer = raceWith(started(), 20_100);
    for (const [career, amount] of [
      [started(), 7000],
      [broke, 7000],
      [poorer, 5000],
      [started({ loan: taken(SMALL), balance: -1 }), 10_000],
      [started({ loan: taken(SMALL), balance: 500 }), 10_000],
    ] as const)
      expect(() => play(career, take(amount))).toThrow("Illegal career event");
  });

  it("goes back a little after every race, outside the earnings", () => {
    const career = started({ loan: taken(SMALL), balance: 3000 });
    const after = raceWith(career, 1000);
    expect(after.loan).toEqual(taken(SMALL, 1));
    expect(after.year.championships[0]?.rounds[0]?.instalment).toBe(657);
    expect(balanceOf(after)).toBe(3000 - 500 - 657);
    expect(earningsOf(after.year.championships[0]!)).toBe(-500);
    // The save file loses nothing
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  });

  it("is over with the last instalment, and another one can be taken", () => {
    const ended = finish(started({ loan: taken(SMALL), balance: 5250 }));
    expect(ended.year.phase).toBe("finished");
    expect(ended.loan).toBeUndefined();
    expect(ended.balance).toBe(0);
  });

  it("goes on in the next year", () => {
    const ended = finish(started({ loan: taken(MIDDLE), balance: 9000 }));
    expect(ended.balance).toBe(9000 - 8 * 688);
    const next = play(ended, { type: "next-year-started" });
    expect(next.loan).toEqual(taken(MIDDLE, 8));
  });

  it("asks for nothing when the race must be run again", () => {
    const career = started({ loan: taken(SMALL), balance: 3000 });
    const { championship, index } = nextRaceOf(career.year)!;
    const { seriesId, contract, grid } = championship;
    const again = play(career, launch(career), {
      type: "result-accepted",
      seriesId,
      round: index,
      report: raceResult(grid, contract.liveryId, {
        [contract.liveryId]: { laps: 0, raceTimeMs: undefined },
      }),
    });
    expect(again.loan).toEqual(taken(SMALL));
    expect(balanceOf(again)).toBe(3000);
  });

  it("can be paid off before, without the interest still to come", () => {
    const career = started({ loan: taken(MIDDLE, 4), balance: 7500 });
    const free = play(career, { type: "loan-repaid" });
    expect(free.loan).toBeUndefined();
    expect(balanceOf(free)).toBe(0);
    expect(() =>
      play({ ...career, balance: 7499 }, { type: "loan-repaid" }),
    ).toThrow("Illegal career event");
    expect(() => play(started(), { type: "loan-repaid" })).toThrow(
      "Illegal career event",
    );
  });
});

describe("the letters of the bank", () => {
  const bankLetters = ({ messages }: Career) =>
    messages.filter(({ kind }) => /^loan|^bankrupt/.test(kind));

  it("come with a loan and when it is over, each with its own id", () => {
    const twice = play(
      started(),
      take(SMALL.amount),
      { type: "loan-repaid" },
      take(MIDDLE.amount),
      { type: "loan-repaid" },
    );
    const letters = bankLetters(twice);
    expect(letters.map(({ kind }) => kind)).toEqual([
      "loan-granted",
      "loan-repaid",
      "loan-granted",
      "loan-repaid",
    ]);
    expect(new Set(letters.map(({ id }) => id)).size).toBe(4);
    expect(letters[2]!.params).toEqual({
      amount: 10_000,
      races: 16,
      instalment: 688,
      interest: 1000,
      date: "2026-01-01",
    });
    expect(letters[3]!.params).toEqual({ amount: 10_000, date: "2026-01-01" });
  });

  it("come after the last instalment, before the year is over", () => {
    const ended = finish(started({ loan: taken(SMALL), balance: 5250 }));
    expect(ended.messages.slice(-2)).toMatchObject([
      {
        kind: "loan-repaid",
        params: { amount: 5000, date: datesOf(ended).at(-1) },
      },
      { kind: "year-summary" },
    ]);
  });

  it("end with the bankruptcy, once and last", () => {
    const over = raceWith(started({ loan: taken(SMALL), balance: 1000 }), 4000);
    expect(bankLetters(over)).toMatchObject([
      { kind: "bankrupt", params: { date: datesOf(over)[0] } },
    ]);
    const { id, kind } = over.messages.at(-1)!;
    expect(kind).toBe("bankrupt");
    const read = play(over, { type: "message-read", messageId: id });
    expect(read.messages.at(-1)!.read).toBe(true);
    expect(bankLetters(read)).toHaveLength(1);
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
      loan: taken(SMALL),
      balance: 2000,
      year: { number: 2027, phase: "offers" },
    });
  });
});

describe("bankruptcy", () => {
  it("comes from a second fall below zero, or from an instalment that cannot be paid", () => {
    const loan = taken(SMALL);
    const again = raceWith(started({ loan, balance: 1000 }), 2002);
    expect(bankStatusOf(again)).toBe("bankrupt");
    const unpaid = raceWith(started({ loan, balance: 656 }), 0);
    expect(balanceOf(unpaid)).toBe(-1);
    expect(unpaid.loan).toEqual(loan);
    expect(bankStatusOf(unpaid)).toBe("bankrupt");
    expect(
      bankStatusOf(raceWith(started({ loan, balance: 657 }), 0)),
    ).toBeUndefined();
  });

  it("comes with the last instalment too", () => {
    const loan = taken(SMALL, 7);
    expect(bankStatusOf(raceWith(started({ loan, balance: 650 }), 0))).toBe(
      "bankrupt",
    );
    expect(raceWith(started({ loan, balance: 651 }), 0).loan).toBeUndefined();
  });

  it("ends the career: only the mail can still be read", () => {
    const over = raceWith(started({ loan: taken(SMALL), balance: 1000 }), 4000);
    const { seriesId } = over.year.championships[0]!;
    const { ownedCarIds, ownedTrackIds } = over;
    for (const event of [
      launch(over),
      take(20_000),
      { type: "loan-repaid" },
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
