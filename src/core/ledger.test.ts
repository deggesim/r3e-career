import { describe, expect, it } from "vitest";
import { applyCareerEvent, startCareer } from "./careerEngine";
import type { Career, CareerEvent } from "./careerYear";
import { balanceOf, nextRaceOf } from "./championship";
import { careerCatalog, raceResult } from "./fixtures";
import { annualOf, movementsOf } from "./ledger";
import { START_BALANCE } from "./rules";

const play = (career: Career, ...events: CareerEvent[]): Career =>
  events.reduce(
    (current, event) => applyCareerEvent(current, event, careerCatalog),
    career,
  );

const started = (): Career =>
  startCareer(
    {
      createdAt: "2026-12-30T06:00:00.000Z",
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

/** In the free seat, with a sponsor, ready for the first race. */
const signed = (career = started()): Career => {
  const { seriesId, contract } = career.year.offers.find(
    (offer) => offer.contract.price === undefined,
  )!;
  return play(
    career,
    {
      type: "contracts-signed",
      seats: [{ seriesId, liveryId: contract.liveryId, sponsor: "results" }],
    },
    { type: "ai-level-set", seriesId, level: 95 },
  );
};

/** First of all, so there is a prize. */
const race = (career: Career): Career => {
  const { championship, index } = nextRaceOf(career.year)!;
  const { seriesId, contract, grid } = championship;
  return play(
    career,
    { type: "race-launched", seriesId, round: index, atMs: 1 },
    {
      type: "result-accepted",
      seriesId,
      round: index,
      report: raceResult(
        [contract.liveryId, ...grid.filter((id) => id !== contract.liveryId)],
        contract.liveryId,
      ),
    },
  );
};

const sumOf = (career: Career) =>
  movementsOf(career).reduce((total, { amount }) => total + amount, 0);

describe("the movements of money", () => {
  it("start from the capital alone", () => {
    expect(movementsOf(started())).toEqual([
      {
        date: "2026-01-01",
        year: 2026,
        kind: "capital",
        amount: START_BALANCE,
      },
    ]);
  });

  it("always add up to the balance, latest first", () => {
    let career = signed();
    while (career.year.phase === "racing") {
      career = race(career);
      expect(sumOf(career)).toBe(balanceOf(career));
    }
    const movements = movementsOf(career);
    const dates = movements.map(({ date }) => date);
    expect(dates).toEqual(dates.toSorted().reverse());
    expect(new Set(movements.map(({ kind }) => kind))).toEqual(
      new Set(["capital", "prize", "sponsor-advance", "sponsor-bonus"]),
    );
    expect(movements[0]!.kind).toBe("sponsor-bonus");
  });

  it("shows the bonus of the team, and still adds up", () => {
    let career = signed();
    career.year.championships[0]!.contract.targetBonus = 1500;
    while (career.year.phase === "racing") career = race(career);
    expect(movementsOf(career)).toContainEqual({
      date: career.year.championships[0]!.rounds.at(-1)!.date,
      year: 2026,
      seriesId: career.year.championships[0]!.seriesId,
      kind: "target-bonus",
      amount: 1500,
    });
    expect(sumOf(career)).toBe(balanceOf(career));
  });

  it("keeps the loan and its early payoff, with the date of the last race", () => {
    let career = race(signed());
    // As if it had been spent: below zero the only way on is a loan
    career = { ...career, balance: career.balance - balanceOf(career) - 1000 };
    const before = sumOf(career) - balanceOf(career);
    career = play(career, { type: "loan-taken", amount: 5000 });
    const date = career.year.championships[0]!.rounds[0]!.date;
    expect(movementsOf(career)[0]).toEqual({
      date,
      year: 2026,
      kind: "loan",
      amount: 5000,
    });
    career = { ...career, balance: career.balance + 10_000 };
    career = play(career, { type: "loan-repaid" });
    expect(movementsOf(career)[0]).toMatchObject({
      kind: "payoff",
      amount: -5000,
    });
    // The hand-made changes to the balance are the only difference
    expect(sumOf(career) - balanceOf(career)).toBe(before - 10_000);
  });

  it("puts a loan of the winter before the seat it pays for", () => {
    const career = signed();
    const [championship] = career.year.championships;
    const contract = { ...championship!.contract, price: 2500 };
    const paid = play(
      {
        ...career,
        year: {
          ...career.year,
          championships: [{ ...championship!, contract }],
        },
      },
      { type: "loan-taken", amount: 5000 },
    );
    expect(
      movementsOf(paid)
        .map(({ kind }) => kind)
        .filter((kind) => kind !== "sponsor-advance"),
    ).toEqual(["seat", "loan", "capital"]);
  });

  it("add up year by year, one line for each reason", () => {
    let career = signed();
    while (career.year.phase === "racing") career = race(career);
    career = signed(play(career, { type: "next-year-started" }));
    career = race(career);
    const years = annualOf(movementsOf(career));
    expect(years.map(({ year }) => year)).toEqual([2027, 2026]);
    expect(years.reduce((total, each) => total + each.total, 0)).toBe(
      balanceOf(career),
    );
    const kinds = years[1]!.lines.map(({ kind }) => kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
});
