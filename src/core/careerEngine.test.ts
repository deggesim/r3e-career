import { describe, expect, it } from "vitest";
import {
  applyCareerEvent,
  canBeSigned,
  signingProblem,
  startCareer,
  type NewCareer,
} from "./careerEngine";
import { bankStatusOf, covers, payoffOf } from "./bank";
import type { Career, CareerEvent, Championship, Offer } from "./careerYear";
import type { CareerCatalog } from "./catalog";
import {
  balanceOf,
  debriefsOf,
  earningsOf,
  isClosed,
  nextRaceOf,
  trustOf,
} from "./championship";
import type { Damage } from "./damage";
import { careerCatalog, raceResult } from "./fixtures";
import { SPONSOR_GOALS, type SponsorGoal } from "./ladder";
import type { RaceReport } from "./raceReport";
import { createRng, shuffle, type Rng } from "./random";
import { LOANS } from "./rules";
import { proposedMinutesOf } from "./series";
import { sponsorsOf } from "./sponsors";

const CLIO = "clio-cup";
const MAZDA = "mazda-mx5-cup";
/** One of the two cars of each series. */
const CLIO_CAR = 1000;
const MAZDA_CAR = 2000;
const ALL_CARS = [
  ...new Set(
    careerCatalog.series.flatMap(({ seats }) => seats.map((s) => s.carId)),
  ),
];
const ALL_TRACKS = careerCatalog.tracks.map(({ id }) => id);
const CAR_OF = new Map(
  careerCatalog.series.flatMap(({ seats }) =>
    seats.map((seat) => [seat.liveryId, seat.carId]),
  ),
);
const TRACK_OF = new Map(
  careerCatalog.tracks.flatMap(({ id, layouts }) =>
    layouts.map((layout) => [layout.id, id]),
  ),
);

const newCareer = (changes: Partial<NewCareer> = {}): Career =>
  startCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada Berg",
      ownedCarIds: ALL_CARS,
      ownedTrackIds: ALL_TRACKS,
      raceMinutes: 20,
      ...changes,
    },
    careerCatalog,
  );

const play = (career: Career, ...events: CareerEvent[]): Career =>
  events.reduce(
    (current, event) => applyCareerEvent(current, event, careerCatalog),
    career,
  );

const seatsIn = (offers: Offer[]) =>
  offers.map(({ seriesId, contract }) => ({
    seriesId,
    liveryId: contract.liveryId,
  }));

const sign = (career: Career, ...offers: Offer[]): Career =>
  play(career, { type: "contracts-signed", seats: seatsIn(offers) });

const withLevels = (career: Career): Career =>
  play(
    career,
    ...career.year.championships.map(({ seriesId }): CareerEvent => ({
      type: "ai-level-set",
      seriesId,
      level: 95,
    })),
  );

/** Clio Cup, then MX-5 Cup, then 944 Cup: signed, with an AI level. */
const started = (count = 1, changes: Partial<NewCareer> = {}): Career => {
  const career = newCareer(changes);
  return withLevels(sign(career, ...career.year.offers.slice(0, count)));
};

const championshipOf = (career: Career, seriesId = CLIO): Championship =>
  career.year.championships.find((each) => each.seriesId === seriesId)!;

const finishAt = (
  { contract, grid }: Championship,
  position: number,
): RaceReport => {
  const order = grid.filter((livery) => livery !== contract.liveryId);
  order.splice(position - 1, 0, contract.liveryId);
  return raceResult(order, contract.liveryId);
};

/** As in a timed race: only the player has no race time. */
const leave = (championship: Championship, laps: number): RaceReport => {
  const { liveryId } = championship.contract;
  return raceResult(championship.grid, liveryId, {
    [liveryId]: { raceTimeMs: undefined, laps },
  });
};

const launch = (career: Career, atMs = 1000): Career => {
  const { championship, index } = nextRaceOf(career.year)!;
  return play(career, {
    type: "race-launched",
    seriesId: championship.seriesId,
    round: index,
    atMs,
  });
};

const accept = (
  career: Career,
  reportOf: (championship: Championship) => RaceReport,
  damage?: Damage,
): Career => {
  const { championship, index } = nextRaceOf(career.year)!;
  return play(career, {
    type: "result-accepted",
    seriesId: championship.seriesId,
    round: index,
    report: reportOf(championship),
    damage,
  });
};

const race = (career: Career, position: number, damage?: Damage): Career =>
  accept(launch(career), (each) => finishAt(each, position), damage);

const playYear = (
  career: Career,
  position: number,
  damage?: Damage,
): Career => {
  let current = career;
  while (current.year.phase === "racing")
    current = race(current, position, damage);
  return current;
};

const withdraw = (career: Career, seriesId = CLIO): Career =>
  play(career, { type: "championship-withdrawn", seriesId });

const own = (
  career: Career,
  { cars = career.ownedCarIds, tracks = career.ownedTrackIds },
): Career =>
  play(career, {
    type: "ownership-changed",
    ownedCarIds: cars,
    ownedTrackIds: tracks,
  });

const nextYear = (career: Career): Career =>
  play(career, { type: "next-year-started" });

const withOffers = (career: Career, offers: Offer[]): Career => ({
  ...career,
  year: { ...career.year, offers },
});

const withPrices = (...prices: number[]): Career => {
  const career = newCareer();
  return withOffers(
    career,
    career.year.offers.map((offer, index) => ({
      ...offer,
      contract: { ...offer.contract, price: prices[index] },
    })),
  );
};

const freeIn = (offers: Offer[]) =>
  offers.filter(({ contract }) => contract.price === undefined);

const kindsOf = (career: Career) => career.messages.map(({ kind }) => kind);
const tracksOf = (rounds: { layoutId: number }[]) =>
  rounds.map(({ layoutId }) => TRACK_OF.get(layoutId)!);
const datesOf = (rounds: { date: string }[]) => rounds.map(({ date }) => date);

const brokenEngine: Damage = {
  parts: { engine: 1, transmission: 0, aerodynamics: 0, suspension: 0 },
  hits: 1,
};

describe("a new career", () => {
  it("starts in the winter of the first year", () => {
    const career = newCareer();
    expect(career).toMatchObject({
      schemaVersion: 3,
      reputation: 20,
      balance: 5000,
      history: [],
      messages: [],
      year: { number: 2026, phase: "offers", championships: [] },
    });
    expect(career.year.offers.map(({ seriesId }) => seriesId)).toEqual([
      CLIO,
      MAZDA,
      "porsche-944-turbo-cup",
    ]);
    expect(Object.keys(career.prestige)).toHaveLength(5);
  });

  it("is the same for the same seed only", () => {
    expect(newCareer()).toEqual(newCareer());
    expect(newCareer().year).not.toEqual(newCareer({ seed: "b" }).year);
  });

  it("needs 4 layouts and a level 1 car", () => {
    expect(() => newCareer({ ownedTrackIds: [100] })).toThrow("layouts");
    // Level 2
    expect(() => newCareer({ ownedCarIds: [4000] })).toThrow("level 1");
    expect(
      newCareer({ ownedCarIds: [CLIO_CAR], ownedTrackIds: [100, 101] }).year
        .offers,
    ).toHaveLength(1);
  });
});

describe("signing", () => {
  it("signs up to 3 seats at once", () => {
    const career = newCareer();
    const { offers } = career.year;
    const signed = sign(career, ...offers);
    expect(signed.year.phase).toBe("racing");
    expect(signed.year.offers).toEqual(offers);
    expect(signed.year.championships).toEqual(
      offers.map(({ seriesId, contract, grid, rounds }) => ({
        seriesId,
        contract,
        grid,
        raceMinutes: career.raceMinutes,
        rounds: rounds.map((round) => ({
          ...round,
          status: "scheduled",
          attempts: 0,
        })),
      })),
    );
  });

  const career = newCareer();
  const [a, b, c] = career.year.offers as [Offer, Offer, Offer];
  const teamMate = {
    ...a,
    contract: { ...a.contract, liveryId: a.contract.liveryId + 1 },
  };
  const clash = { ...b, turn: a.turn };
  const withoutClio = {
    ...career,
    ownedCarIds: ALL_CARS.filter(
      (id) => id !== CAR_OF.get(a.contract.liveryId),
    ),
  };

  it.each<[string, Career, Offer[]]>([
    ["none", career, []],
    ["too-many", career, [a, b, c, c]],
    ["same-series", withOffers(career, [a, teamMate]), [a, teamMate]],
    ["same-dates", withOffers(career, [a, clash]), [a, clash]],
    ["not-owned", withoutClio, [b, a]],
    ["too-expensive", withPrices(3000, 2001), [a, b]],
  ])("refuses: %s", (problem, from, offers) => {
    expect(signingProblem(from, seatsIn(offers), careerCatalog)).toBe(problem);
    expect(() => sign(from, ...offers)).toThrow("Illegal career event");
  });

  it("accepts prices that the balance just covers", () => {
    const from = withPrices(3000, 2000);
    const offers = from.year.offers.slice(0, 2);
    expect(
      signingProblem(from, seatsIn(offers), careerCatalog),
    ).toBeUndefined();
    expect(balanceOf(sign(from, ...offers))).toBe(0);
  });

  it("throws for a seat that is not on offer", () => {
    const seats = [{ seriesId: CLIO, liveryId: b.contract.liveryId }];
    expect(() => signingProblem(career, seats, careerCatalog)).toThrow();
    expect(() => play(career, { type: "contracts-signed", seats })).toThrow();
  });

  it("does not sell a livery that the game no longer has", () => {
    const catalog: CareerCatalog = {
      ...careerCatalog,
      series: careerCatalog.series.filter(({ id }) => id !== CLIO),
    };
    expect(signingProblem(career, seatsIn([a]), catalog)).toBe("not-owned");
  });
});

describe("a race", () => {
  it("runs two championships by date", () => {
    let career = started(2);
    const all = career.year.championships
      .flatMap(({ seriesId, rounds }) =>
        rounds.map(({ date }) => `${date} ${seriesId}`),
      )
      .sort();
    const raced: string[] = [];
    while (career.year.phase === "racing") {
      const { championship, round } = nextRaceOf(career.year)!;
      const other = career.year.championships.find((c) => c !== championship)!;
      const index = other.rounds.findIndex(({ status }) => status !== "done");
      if (index >= 0)
        expect(() =>
          play(career, {
            type: "race-launched",
            seriesId: other.seriesId,
            round: index,
            atMs: 1,
          }),
        ).toThrow("is not next");
      raced.push(`${round.date} ${championship.seriesId}`);
      career = race(career, 5);
    }
    expect(raced).toEqual(all);
  });

  it("can be cancelled and launched again", () => {
    const launched = launch(started());
    expect(championshipOf(launched).rounds[0]).toMatchObject({
      status: "awaiting-result",
      attempts: 1,
      launchedAtMs: 1000,
    });
    const cancelled = play(launched, {
      type: "race-cancelled",
      seriesId: CLIO,
      round: 0,
    });
    expect(championshipOf(launch(cancelled, 2000)).rounds[0]).toMatchObject({
      status: "awaiting-result",
      attempts: 2,
      launchedAtMs: 2000,
    });
  });

  it("lets a false start be raced again", () => {
    const career = started();
    const after = accept(
      launch(career),
      (each) => leave(each, 0),
      brokenEngine,
    );
    expect(championshipOf(after).rounds[0]).toEqual({
      ...championshipOf(career).rounds[0],
      attempts: 1,
    });
    expect(championshipOf(after).rounds[0]).not.toHaveProperty("damage");
    expect(after.messages).toEqual(started().messages);
    expect(championshipOf(race(after, 3)).rounds[0]?.status).toBe("done");
  });

  it("puts the player in their own car when they drove another one", () => {
    const after = accept(launch(started()), ({ grid, contract }) => {
      const other = grid.find((livery) => livery !== contract.liveryId)!;
      return raceResult(
        [other, ...grid.filter((livery) => livery !== other)],
        other,
      );
    });
    expect(debriefsOf(championshipOf(after))[0]?.position).toBe(1);
  });

  it("keeps the damage and comments the result", () => {
    const career = started();
    const { target } = championshipOf(career).contract;
    const after = race(career, target, brokenEngine);
    expect(championshipOf(after).rounds[0]?.damage).toEqual(brokenEngine);
    expect(after.messages.slice(1)).toEqual([
      {
        id: "2026-clio-cup-0-race-comment",
        year: 2026,
        seriesId: CLIO,
        round: 0,
        kind: "race-comment",
        params: { position: target, target, trustChange: 0, trust: 50 },
        read: false,
      },
    ]);
  });

  it("writes to the player when trust falls below 40, once", () => {
    let career = started();
    for (let i = 0; i < 3; i++)
      career = accept(launch(career), (each) => leave(each, 5));
    expect(kindsOf(career)).toEqual([
      "team-welcome",
      "race-comment",
      "race-comment",
      "trust-low",
      "race-comment",
    ]);
    expect(career.messages[1]?.params).not.toHaveProperty("position");
    const messageId = career.messages[3]!.id;
    expect(
      play(career, { type: "message-read", messageId }).messages.map(
        ({ read }) => read,
      ),
    ).toEqual([false, false, false, true, false]);
    expect(
      play(career, { type: "all-messages-read" }).messages.map(
        ({ read }) => read,
      ),
    ).toEqual([true, true, true, true, true]);
  });

  it("remembers the AI level a race was launched with", () => {
    const career = play(launch(started()), {
      type: "ai-level-set",
      seriesId: CLIO,
      level: 90,
    });
    expect(championshipOf(career).rounds[0]!.aiLevel).toBe(95);
  });

  it("keeps the AI level open until two results of its championship", () => {
    const setLevel = (career: Career) =>
      play(career, { type: "ai-level-set", seriesId: CLIO, level: 100 });
    let career = started(2);
    while (debriefsOf(championshipOf(career)).length < 2)
      career = race(setLevel(career), 5);
    expect(championshipOf(career).aiLevel).toBe(100);
    expect(championshipOf(career, MAZDA).aiLevel).toBe(95);
    expect(() => setLevel(career)).toThrow("locked");
  });
});

describe("the end of a year", () => {
  it("closes a championship with its last race and the year with the last championship", () => {
    let career = started(2);
    while (!career.year.championships.some(isClosed)) career = race(career, 1);
    expect(career.year.phase).toBe("racing");
    expect(career.reputation).toBe(20);
    expect(career.messages.at(-1)).toMatchObject({
      kind: "championship-closed",
      seriesId: career.year.championships.find(isClosed)!.seriesId,
      params: {
        finalPosition: 1,
        averagePlace: 1,
        target: career.year.championships.find(isClosed)!.contract.target,
      },
    });

    career = playYear(career, 1);
    // 25 for each title, up to the ceiling of level 1: the average, not the sum
    expect(career.reputation).toBe(37);
    expect(career.year).toMatchObject({
      phase: "finished",
      result: { reputation: 37 },
    });
    // 5,000, the seat of 2,500 next to the free one, and 16 wins of 2,500 without a salary
    expect(career.balance).toBe(42_500);
    expect(kindsOf(career).slice(-2)).toEqual([
      "championship-closed",
      "year-summary",
    ]);
    expect(career.messages.at(-1)).toMatchObject({
      id: "2026-year-summary",
      params: { reputationChange: 17, reputation: 37 },
    });
  });

  it("tells the average place with one decimal", () => {
    let career = started();
    for (const position of [3, 3, 3, 3, 3, 4, 4, 4])
      career = race(career, position);
    // 27 / 8 = 3.375
    expect(
      career.messages.find(({ kind }) => kind === "championship-closed")?.params
        .averagePlace,
    ).toBe(3.4);
  });

  it("is followed by a winter, and the year stays in the history", () => {
    const first = playYear(started(), 1);
    const second = nextYear(first);
    expect(second.year).toMatchObject({
      number: 2027,
      phase: "offers",
      championships: [],
    });
    expect(second.year.offers[0]).toMatchObject({
      seriesId: CLIO,
      isRenewal: true,
    });
    expect(second.history).toEqual([{ ...first.year, offers: [] }]);
    // A team that asks for money wants the driver too
    expect(freeIn(second.year.offers).length).toBeLessThan(
      second.year.offers.length,
    );
    expect(second.messages.at(-1)).toMatchObject({
      id: "2027-offers-open",
      params: { offers: second.year.offers.length },
    });
  });

  it("saves the prestige of the teams that a game update adds", () => {
    const [clio, ...others] = careerCatalog.series;
    const added = { ...clio!.seats[0]!, liveryId: 1900, teamName: "New Team" };
    const catalog = {
      ...careerCatalog,
      series: [{ ...clio!, seats: [...clio!.seats, added] }, ...others],
    };
    const first = playYear(started(), 5);
    const { prestige } = applyCareerEvent(
      first,
      { type: "next-year-started" },
      catalog,
    );
    expect(prestige[CLIO]).toMatchObject(first.prestige[CLIO]!);
    expect(prestige[CLIO]).toHaveProperty("New Team");
  });
});

describe("withdrawing", () => {
  it("lets the player leave before the first result at no cost", () => {
    const offer = withPrices(3000);
    const signed = withLevels(sign(offer, ...offer.year.offers.slice(0, 2)));
    expect(balanceOf(signed)).toBe(2000);
    const left = withdraw(signed);
    expect(balanceOf(left)).toBe(5000);
    expect(left.year.championships.map(({ seriesId }) => seriesId)).toEqual([
      MAZDA,
    ]);
    const { target } = championshipOf(left, MAZDA).contract;
    // On target: the championship left does not lower the average
    expect(playYear(left, target).reputation).toBe(20);
  });

  it("asks 10 points for leaving later, and keeps the races", () => {
    const career = race(started(), 3);
    const left = withdraw(career);
    expect(championshipOf(left)).toEqual({
      ...championshipOf(career),
      rounds: championshipOf(career).rounds.slice(0, 1),
      withdrawn: true,
    });
    expect(left.year.phase).toBe("finished");
    expect(left.reputation).toBe(10);
    expect(left.balance).toBe(balanceOf(career));
    expect(kindsOf(left)).toEqual([
      "team-welcome",
      "race-comment",
      "year-summary",
    ]);
    expect(nextYear(left).year.offers.some((offer) => offer.isRenewal)).toBe(
      false,
    );
  });

  it("does not give back the price of a seat after a result", () => {
    const offer = withPrices(3000);
    const signed = withLevels(sign(offer, offer.year.offers[0]!));
    const left = withdraw(race(signed, 3));
    // 5000, the price, and the prize of a third place without a salary
    expect(left.balance).toBe(5000 - 3000 + 1500);
    expect(left.reputation).toBe(10);
  });

  it("closes the year when the player leaves the only championship", () => {
    const left = withdraw(started());
    expect(left.year).toMatchObject({
      phase: "finished",
      championships: [],
      result: { reputation: 20 },
    });
    expect(nextYear(left).year).toMatchObject({
      number: 2027,
      phase: "offers",
    });
  });

  it("closes the year when the others are already closed", () => {
    let career = started(2);
    while (!career.year.championships.some(isClosed)) career = race(career, 1);
    const open = career.year.championships.find((each) => !isClosed(each))!;
    const left = withdraw(career, open.seriesId);
    // 17, up to the ceiling, and -10
    expect(left.year.result?.reputation).toBe(24);
  });
});

describe("what the player owns", () => {
  it("moves the races of a track that is no longer owned", () => {
    const career = launch(race(started(2), 5));
    const kept = ALL_TRACKS.slice(0, 5);
    const after = own(career, { tracks: kept });
    expect(after.ownedTrackIds).toEqual(kept);
    let moved = 0;
    after.year.championships.forEach(({ rounds }, i) => {
      const before = career.year.championships[i]!.rounds;
      expect(datesOf(rounds)).toEqual(datesOf(before));
      const tracks = tracksOf(rounds);
      rounds.forEach((round, index) => {
        const wasOwned = kept.includes(tracksOf(before)[index]!);
        if (round.status !== "scheduled" || wasOwned) {
          expect(round).toEqual(before[index]);
          return;
        }
        moved++;
        expect(kept).toContain(tracks[index]);
        expect(tracks[index]).not.toBe(tracks[index - 1]);
        expect(tracks[index]).not.toBe(tracks[index + 1]);
      });
    });
    expect(moved).toBeGreaterThan(0);
  });

  it("leaves the race that awaits its result, until it must be raced again", () => {
    const career = launch(started());
    const lost = tracksOf(championshipOf(career).rounds)[0]!;
    const after = own(career, {
      tracks: ALL_TRACKS.filter((id) => id !== lost),
    });
    const [round] = championshipOf(after).rounds;
    expect(round).toEqual(championshipOf(career).rounds[0]);
    expect(
      championshipOf(accept(after, (each) => finishAt(each, 5))).rounds[0]
        ?.layoutId,
    ).toBe(round?.layoutId);

    const cancelled = play(after, {
      type: "race-cancelled",
      seriesId: CLIO,
      round: 0,
    });
    const falseStart = accept(after, (each) => leave(each, 0));
    for (const again of [cancelled, falseStart]) {
      expect(tracksOf(championshipOf(again).rounds)[0]).not.toBe(lost);
      expect(again.year.championships[0]?.rounds[0]).toMatchObject({
        status: "scheduled",
        date: round?.date,
      });
    }
  });

  it("finds a layout even with two tracks, when none is left to choose from", () => {
    const after = own(started(), { tracks: [100, 101] });
    expect(tracksOf(championshipOf(after).rounds).every((id) => id < 102)).toBe(
      true,
    );
  });

  it("moves the rounds of the offers, the same way in one series", () => {
    const career = newCareer();
    const [a, ...others] = career.year.offers;
    const teamMate = {
      ...a!,
      contract: { ...a!.contract, liveryId: a!.contract.liveryId + 1 },
    };
    const kept = ALL_TRACKS.slice(5);
    const { offers } = own(withOffers(career, [a!, teamMate, ...others]), {
      tracks: kept,
    }).year;
    expect(offers).toHaveLength(4);
    expect(offers[0]!.rounds).toEqual(offers[1]!.rounds);
    expect(datesOf(offers[0]!.rounds)).toEqual(datesOf(a!.rounds));
    for (const { rounds } of offers)
      for (const id of tracksOf(rounds)) expect(kept).toContain(id);
  });

  it("does not draw the offers again while a free one can be signed", () => {
    const career = newCareer({ ownedCarIds: [CLIO_CAR] });
    const more = own(career, { cars: ALL_CARS });
    expect(more.year).toEqual(career.year);
    expect(more.ownedCarIds).toEqual(ALL_CARS);
  });

  it("draws the winter again when no free offer can be signed", () => {
    const first = newCareer({ ownedCarIds: [CLIO_CAR] });
    expect(own(first, { cars: [MAZDA_CAR] })).toEqual(
      newCareer({ ownedCarIds: [MAZDA_CAR] }),
    );

    // In a later winter the last year still counts: the renewal comes back
    const mazda = playYear(started(1, { ownedCarIds: [MAZDA_CAR] }), 1);
    const second = nextYear(own(mazda, { cars: [CLIO_CAR] }));
    expect(second.year.offers.some((offer) => offer.isRenewal)).toBe(false);
    const again = own(second, { cars: [MAZDA_CAR] });
    expect(again.year.number).toBe(2027);
    expect(again.year.offers[0]).toMatchObject({
      seriesId: MAZDA,
      isRenewal: true,
    });
    expect(again.history).toEqual(second.history);
    const free = freeIn(again.year.offers).length;
    expect(free).not.toBe(freeIn(second.year.offers).length);
    expect(again.messages).toEqual([
      ...second.messages.slice(0, -1),
      { ...second.messages.at(-1), params: { offers: free } },
    ]);
  });

  it("can change after the end of a year, without touching it", () => {
    const finished = playYear(started(), 5);
    const after = own(finished, { cars: [MAZDA_CAR], tracks: [100, 101] });
    expect(after.year).toEqual(finished.year);
  });

  it("refuses to leave the career without tracks or without a level 1 car", () => {
    for (const career of [newCareer(), started(), playYear(started(), 5)]) {
      expect(() => own(career, { tracks: [100] })).toThrow("layouts");
      expect(() => own(career, { cars: [4000, 5000] })).toThrow("level 1");
      expect(() => own(career, { cars: [] })).toThrow("level 1");
    }
  });
});

describe("illegal events", () => {
  const winter = newCareer();
  const signed = sign(winter, winter.year.offers[0]!);
  const ready = started();
  const launched = launch(ready);
  const finished = playYear(ready, 5);
  const left = withdraw(
    race(started(2), 5),
    nextRaceOf(started(2).year)!.championship.seriesId,
  );
  const report = finishAt(championshipOf(ready), 5);
  const level = (value: number, seriesId = CLIO): CareerEvent => ({
    type: "ai-level-set",
    seriesId,
    level: value,
  });
  const go = (round: number, seriesId = CLIO): CareerEvent => ({
    type: "race-launched",
    seriesId,
    round,
    atMs: 1,
  });
  const cancel: CareerEvent = {
    type: "race-cancelled",
    seriesId: CLIO,
    round: 0,
  };
  const result: CareerEvent = {
    type: "result-accepted",
    seriesId: CLIO,
    round: 0,
    report,
  };
  const quit = (seriesId = CLIO): CareerEvent => ({
    type: "championship-withdrawn",
    seriesId,
  });

  it.each<[string, Career, CareerEvent]>([
    [
      "a second signing",
      signed,
      { type: "contracts-signed", seats: seatsIn(winter.year.offers) },
    ],
    ["an AI level before the contracts", winter, level(95)],
    ["an AI level out of range", ready, level(121)],
    ["half an AI level", ready, level(95.5)],
    ["an AI level for another series", ready, level(95, MAZDA)],
    [
      "an AI level for a championship left after one race",
      left,
      level(95, left.year.championships.find((c) => c.withdrawn)!.seriesId),
    ],
    ["a race without a contract", winter, go(0)],
    ["a race without an AI level", signed, go(0)],
    ["a race out of order", ready, go(1)],
    ["a race of another series", ready, go(0, MAZDA)],
    ["a race launched twice", launched, go(0)],
    ["a race after the year", finished, go(7)],
    ["a race cancelled before the launch", ready, cancel],
    ["a result nobody is waiting for", ready, result],
    ["a result for a finished round", race(ready, 5), result],
    ["leaving in winter", winter, quit()],
    ["leaving a championship never signed", ready, quit(MAZDA)],
    ["leaving while a race awaits its result", launched, quit()],
    [
      "leaving twice",
      left,
      quit(left.year.championships.find((c) => c.withdrawn)!.seriesId),
    ],
    ["leaving after the year", finished, quit()],
    ["a new year during a year", ready, { type: "next-year-started" }],
    ["a new year in winter", winter, { type: "next-year-started" }],
  ])("refuses %s", (_, career, event) => {
    const before = JSON.stringify(career);
    expect(() => play(career, event)).toThrow("Illegal career event");
    expect(JSON.stringify(career)).toBe(before);
  });
});

/** What must be true after every event. Plain checks: thousands of `expect` are slow. */
const problemsOf = (career: Career): string[] => {
  const { year, reputation, ownedTrackIds } = career;
  const rounds = year.championships.flatMap((each) => each.rounds);
  const open = year.phase === "offers" ? year.offers : [];
  const toRace = [
    ...rounds.filter(({ status }) => status === "scheduled"),
    ...open.flatMap((offer) => offer.rounds),
  ];
  const checks: Record<string, boolean> = {
    "a date is shared": new Set(datesOf(rounds)).size < rounds.length,
    "the player is not on a grid": [...year.championships, ...open].some(
      ({ grid, contract }) => !grid.includes(contract.liveryId),
    ),
    "a grid is too large": [...year.championships, ...open].some(
      ({ grid }) => grid.length > 24,
    ),
    "the reputation is out of range": !(reputation >= 0 && reputation <= 100),
    "two rounds await":
      rounds.filter((r) => r.status === "awaiting-result").length > 1,
    "a race is on a lost track": tracksOf(toRace).some(
      (id) => !ownedTrackIds.includes(id),
    ),
    "the message has another number of offers":
      year.phase === "offers" &&
      career.messages.some(
        (item) =>
          item.kind === "offers-open" &&
          item.year === year.number &&
          item.params.offers !== year.offers.length,
      ),
    "nothing can be done":
      year.phase === "racing" && nextRaceOf(year) === undefined,
  };
  return Object.keys(checks).filter((name) => checks[name]);
};

/** At random, but always enough to go on. */
const randomOwnership = (rng: Rng): CareerEvent => ({
  type: "ownership-changed",
  ownedCarIds: [
    shuffle([CLIO_CAR, MAZDA_CAR, 3000], rng)[0]!,
    ...ALL_CARS.filter(() => rng() < 0.5),
  ],
  ownedTrackIds: shuffle(ALL_TRACKS, rng).slice(0, 2 + Math.floor(rng() * 9)),
});

/** Often enough to need the bank, not to end every career. */
const randomDamage = (rng: Rng): Damage | undefined =>
  rng() < 0.12
    ? {
        parts: {
          engine: rng(),
          transmission: rng(),
          aerodynamics: rng(),
          suspension: rng(),
        },
        hits: 1,
      }
    : undefined;

it("stays consistent for hundreds of random careers", () => {
  const seen = {
    withdrawn: 0,
    left: 0,
    cancelled: 0,
    movedRounds: 0,
    bought: 0,
    redrawn: 0,
    loans: 0,
    repaid: 0,
    bankrupt: 0,
    sponsored: 0,
  };
  let years = 0;
  for (let i = 0; i < 300; i++) {
    const rng = createRng(`random career ${i}`);
    let career = newCareer({ seed: `career ${i}` });
    const step = (event: CareerEvent) => {
      career = play(career, event);
      const problems = problemsOf(career);
      if (problems.length > 0)
        throw new Error(`Career ${i}, ${event.type}: ${problems.join(", ")}`);
    };
    /** The money borrowed: always below zero, at times above. */
    const borrow = (): number => {
      const status = bankStatusOf(career);
      if (career.loan || status === "bankrupt") return 0;
      if (!status && rng() > 0.05) return 0;
      const [loan] = shuffle(
        LOANS.filter((each) => covers(each, balanceOf(career))),
        rng,
      );
      seen.loans++;
      step({ type: "loan-taken", amount: loan!.amount });
      return loan!.amount;
    };

    for (let year = 1; year <= 6; year++) {
      if (rng() < 0.3) {
        const before = seatsIn(career.year.offers);
        step(randomOwnership(rng));
        const after = seatsIn(career.year.offers);
        if (JSON.stringify(after) !== JSON.stringify(before)) seen.redrawn++;
      }
      const startBalance = career.balance;
      let borrowed = borrow();
      let repaid = 0;
      // As many seats as chance allows, one at least
      const wanted = 1 + Math.floor(rng() * 3);
      const seats: Offer[] = [];
      for (const offer of shuffle(career.year.offers, rng))
        if (
          seats.length < wanted &&
          !signingProblem(career, seatsIn([...seats, offer]), careerCatalog)
        )
          seats.push(offer);
      const sponsored = rng() < 0.5 ? Math.floor(rng() * seats.length) : -1;
      const [sponsor] = shuffle([...SPONSOR_GOALS], rng);
      step({
        type: "contracts-signed",
        seats: seatsIn(seats).map((seat, i) =>
          i === sponsored ? { ...seat, sponsor } : seat,
        ),
      });
      if (sponsored >= 0) seen.sponsored++;
      seen.bought += seats.length - freeIn(seats).length;
      for (const { seriesId } of seats)
        step({ type: "ai-level-set", seriesId, level: 95 });

      while (career.year.phase === "racing") {
        borrowed += borrow();
        const { loan } = career;
        if (loan && rng() < 0.2 && balanceOf(career) >= payoffOf(loan)) {
          seen.repaid++;
          repaid += payoffOf(loan);
          step({ type: "loan-repaid" });
        }
        if (bankStatusOf(career) === "bankrupt") break;
        const { championship, index } = nextRaceOf(career.year)!;
        const { seriesId, contract, grid } = championship;
        if (rng() < 0.03) {
          seen[index > 0 ? "withdrawn" : "left"]++;
          step({ type: "championship-withdrawn", seriesId });
          continue;
        }
        step({ type: "race-launched", seriesId, round: index, atMs: 1 });
        if (rng() < 0.05) {
          const layoutsIn = () =>
            career.year.championships.flatMap(({ rounds }) =>
              rounds.map(({ layoutId }) => layoutId),
            );
          const before = layoutsIn();
          step(randomOwnership(rng));
          seen.movedRounds += layoutsIn().filter(
            (layoutId, i) => layoutId !== before[i],
          ).length;
        }
        if (rng() < 0.05) {
          seen.cancelled++;
          step({ type: "race-cancelled", seriesId, round: index });
          continue;
        }
        step({
          type: "result-accepted",
          seriesId,
          round: index,
          report:
            rng() < 0.1
              ? leave(championship, Math.floor(rng() * 10))
              : raceResult(shuffle(grid, rng), contract.liveryId),
          damage: randomDamage(rng),
        });
      }

      if (career.year.phase === "racing") {
        seen.bankrupt++;
        break;
      }
      years++;
      const instalments = career.year.championships
        .flatMap(({ rounds }) => rounds)
        .reduce((total, { instalment }) => total + (instalment ?? 0), 0);
      for (const each of career.year.championships) {
        expect(trustOf(each)).toBeGreaterThanOrEqual(0);
        expect(trustOf(each)).toBeLessThanOrEqual(100);
      }
      const earnings = career.year.championships.map(earningsOf);
      expect(career.balance).toBe(
        earnings.reduce(
          (total, each) => total + each,
          startBalance + borrowed - instalments - repaid,
        ),
      );
      borrow();
      if (bankStatusOf(career) === "bankrupt") {
        seen.bankrupt++;
        break;
      }
      step({ type: "next-year-started" });
      expect(career.history).toHaveLength(year);
      expect(freeIn(career.year.offers)).not.toHaveLength(0);
    }
    expect(new Set(career.messages.map(({ id }) => id)).size).toBe(
      career.messages.length,
    );
    // The save file loses nothing
    expect(JSON.parse(JSON.stringify(career))).toEqual(career);
  }
  expect(years).toBeGreaterThan(700);
  for (const [name, count] of Object.entries(seen))
    expect(count, name).toBeGreaterThan(30);
  // 300 careers take more than the usual 5 seconds on a slow machine
}, 30_000);

describe("race length of a contract", () => {
  it("is fixed when the contract is signed", () => {
    const career = newCareer({ raceFormat: "long" });
    const [offer] = career.year.offers;
    const [seat] = seatsIn([offer!]);
    expect(sign(career, offer!).year.championships[0]!.raceMinutes).toBe(
      proposedMinutesOf(career, offer!.seriesId),
    );
    const chosen = play(career, {
      type: "contracts-signed",
      seats: [{ ...seat!, raceMinutes: 12 }],
    });
    expect(chosen.year.championships[0]!.raceMinutes).toBe(12);
  });

  it.each([0, -5, 2.5, Number.NaN])("refuses %s minutes", (raceMinutes) => {
    const career = newCareer();
    const [seat] = seatsIn(career.year.offers.slice(0, 1));
    expect(() =>
      play(career, {
        type: "contracts-signed",
        seats: [{ ...seat!, raceMinutes }],
      }),
    ).toThrow("Illegal career event");
  });
});

describe("signing with a sponsor", () => {
  const signWith = (career: Career, ...sponsors: (SponsorGoal | undefined)[]) =>
    play(career, {
      type: "contracts-signed",
      seats: seatsIn(career.year.offers.slice(0, sponsors.length)).map(
        (seat, i) => ({ ...seat, sponsor: sponsors[i] }),
      ),
    });

  it("gives the advance at once, and takes it back with a free withdrawal", () => {
    const signed = signWith(withPrices(), "clean", undefined);
    expect(championshipOf(signed).sponsor).toBe("clean");
    expect(championshipOf(signed, MAZDA)).not.toHaveProperty("sponsor");
    // The brand of that winter, whatever the window says
    expect(championshipOf(signed).sponsorId).toBe(
      sponsorsOf(signed.seed, signed.year.number).clean.id,
    );
    expect(championshipOf(signed, MAZDA)).not.toHaveProperty("sponsorId");
    expect(balanceOf(signed)).toBe(7000);
    expect(balanceOf(withdraw(signed))).toBe(5000);
  });

  it("writes after the teams that welcome the driver", () => {
    const signed = signWith(withPrices(), "clean", undefined);
    expect(
      signed.messages.map(({ id, params }) => [id, Object.keys(params)]),
    ).toEqual([
      ["2026-clio-cup-team-welcome", []],
      ["2026-mazda-mx5-cup-team-welcome", []],
      ["2026-clio-cup-sponsor-signed", []],
    ]);
  });

  it("takes its letters away with a championship left before its first race", () => {
    const left = withdraw(signWith(withPrices(), "clean", undefined));
    expect(left.messages.map(({ id }) => id)).toEqual([
      "2026-mazda-mx5-cup-team-welcome",
    ]);
  });

  it("writes how it ended, after the team", () => {
    const over = playYear(withLevels(signWith(withPrices(), "clean")), 1);
    expect(kindsOf(over).slice(-3)).toEqual([
      "championship-closed",
      "sponsor-closed",
      "year-summary",
    ]);
  });

  it("writes to who leaves after a result, too", () => {
    const left = withdraw(race(withLevels(signWith(withPrices(), "clean")), 5));
    expect(kindsOf(left).slice(-3)).toEqual([
      "race-comment",
      "sponsor-closed",
      "year-summary",
    ]);
  });

  it("pays for a seat that the balance does not cover", () => {
    const career = withPrices(6500);
    const seats = seatsIn(career.year.offers.slice(0, 1));
    expect(signingProblem(career, seats, careerCatalog)).toBe("too-expensive");
    expect(canBeSigned(career, seats, careerCatalog)).toBe(true);
    expect(balanceOf(signWith(career, "clean"))).toBe(500);
    expect(() => signWith(career, "results")).toThrow("too-expensive");
  });

  it("moves to the seat that pays more", () => {
    const career = withPrices(6500);
    const [first, second] = career.year.offers;
    second!.contract.level = 5;
    first!.contract.price = 12_000;
    const [dear, other] = seatsIn([first!, second!]);
    const seats = [{ ...dear!, sponsor: "clean" as const }, other!];
    expect(signingProblem(career, seats, careerCatalog)).toBe("too-expensive");
    expect(canBeSigned(career, seats, careerCatalog)).toBe(true);
  });

  it("does not open a seat above the best advance", () => {
    const career = withPrices(11_001);
    const seats = seatsIn(career.year.offers.slice(0, 1));
    expect(canBeSigned(career, seats, careerCatalog)).toBe(false);
  });

  it("refuses two sponsors, or one that does not exist", () => {
    expect(() => signWith(newCareer(), "clean", "results")).toThrow(
      "Illegal career event",
    );
    expect(() => signWith(newCareer(), "huge" as SponsorGoal)).toThrow(
      "Illegal career event",
    );
  });
});
