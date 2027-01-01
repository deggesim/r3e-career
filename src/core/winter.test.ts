import { describe, expect, it } from "vitest";
import type { Championship, Offer, Year } from "./careerYear";
import { seatsOf, type CareerCatalog } from "./catalog";
import { careerCatalog, raceResult } from "./fixtures";
import { freeReachOf, reachOf, seatPriceOf, termsOf } from "./ladder";
import { ROOKIE_SEAT_PRICE } from "./rules";
import { SERIES, seriesOf } from "./series";
import { drawWinter, MAX_OFFERS } from "./winter";

type Input = Parameters<typeof drawWinter>[0];

const winter = (
  changes: Partial<Input> = {},
  catalog: CareerCatalog = careerCatalog,
) =>
  drawWinter(
    {
      seed: "seed",
      number: 2028,
      reputation: 20,
      ownedCarIds: catalog.series.flatMap(({ seats }) =>
        seats.map((seat) => seat.carId),
      ),
      ownedTrackIds: catalog.tracks.map((track) => track.id),
      prestige: {},
      ...changes,
    },
    catalog,
  );

const SEEDS = Array.from({ length: 200 }, (_, index) => `seed ${index}`);

/** The same 24 seats for each series, with other ids. Cars: the first livery and 50 more. */
const catalogOf = (ids: string[]): CareerCatalog => ({
  ...careerCatalog,
  series: ids.map((id, index) => ({
    id,
    seats: careerCatalog.series[0]!.seats.map((seat) => ({
      ...seat,
      liveryId: seat.liveryId + index * 1000,
      carId: seat.carId + index * 1000,
    })),
  })),
});

/** Results that take the trust from 50 to the number in the name. `null`: left the race. */
const TRUST_60 = [1, 14];
const TRUST_40 = [null];
const TRUST_39 = [24, 19];

const raced = (
  seriesId: string,
  liveryId: number,
  positions: (number | null)[] = TRUST_60,
  catalog = careerCatalog,
): Championship => {
  const seats = seatsOf(catalog, seriesId);
  const others = seats
    .map((seat) => seat.liveryId)
    .filter((id) => id !== liveryId);
  return {
    seriesId,
    contract: {
      teamName: seats.find((seat) => seat.liveryId === liveryId)!.teamName,
      liveryId,
      band: "weak",
      level: seriesOf(seriesId).level,
      target: 16,
      price: 3000,
    },
    grid: [liveryId, ...others],
    rounds: positions.map((position, index) => ({
      layoutId: 200,
      date: `2027-03-0${index + 1}`,
      status: "done",
      attempts: 1,
      report: raceResult(
        others.toSpliced((position ?? 1) - 1, 0, liveryId),
        liveryId,
        position === null ? { [liveryId]: { raceTimeMs: undefined } } : {},
      ),
    })),
  };
};

const lastYear = (...championships: Championship[]): Year => ({
  number: 2027,
  phase: "finished",
  offers: [],
  championships,
});

const seatOf = (
  { seriesId, contract }: Offer,
  catalog: CareerCatalog = careerCatalog,
) =>
  seatsOf(catalog, seriesId).find(
    (seat) => seat.liveryId === contract.liveryId,
  )!;

const datesOf = ({ rounds }: Offer) => rounds.map(({ date }) => date);
const idsOf = (offers: Offer[]) => offers.map(({ seriesId }) => seriesId);
const teamsOf = (offers: Offer[]) =>
  offers.map(({ contract }) => contract.teamName);

/** Prestige of the 8 teams of the Clio Cup, from Team 1. */
const clioPrestige = (...values: number[]) => ({
  "clio-cup": Object.fromEntries(
    values.map((value, index) => [`Team ${index + 1}`, value]),
  ),
});

describe("prestige", () => {
  it("is spread evenly from 10 to 95 in every series", () => {
    const { prestige } = winter();
    expect(Object.keys(prestige)).toEqual(
      careerCatalog.series.map(({ id }) => id),
    );
    for (const teams of Object.values(prestige))
      expect(Object.values(teams).sort((a, b) => a - b)).toEqual([
        10, 22, 34, 46, 59, 71, 83, 95,
      ]);
    expect(prestige["clio-cup"]).not.toEqual(prestige["mazda-mx5-cup"]);
  });

  it("is kept, and drawn only for new teams and series", () => {
    const known = {
      "clio-cup": { "Team 1": 50, "Gone Team": 12 },
      "gone-series": { "Team 1": 33 },
    };
    const { prestige } = winter({ prestige: known });
    expect(prestige).toMatchObject(known);
    expect(Object.keys(prestige["clio-cup"]!)).toHaveLength(9);
    for (const value of Object.values(prestige["clio-cup"]!)) {
      expect(value).toBeGreaterThanOrEqual(10);
      expect(value).toBeLessThanOrEqual(95);
    }
    expect(Object.keys(prestige["mazda-mx5-cup"]!)).toHaveLength(8);
  });
});

describe("the first winter", () => {
  it("opens with one seat from each level 1 series", () => {
    for (const seed of SEEDS) {
      const { offers } = winter({ seed });
      expect(idsOf(offers)).toEqual([
        "clio-cup",
        "mazda-mx5-cup",
        "porsche-944-turbo-cup",
      ]);
      expect(new Set(offers.map(({ turn }) => turn)).size).toBe(3);
      for (const { contract, isRenewal } of offers) {
        expect(contract).toMatchObject({ band: "weak", level: 1, target: 16 });
        expect(isRenewal).toBeUndefined();
      }
    }
  });

  it("can hold 8 offers", () => {
    const level1 = SERIES.filter(({ level }) => level === 1);
    const ids = level1.map(({ id }) => id);
    expect(idsOf(winter({}, catalogOf(ids)).offers)).toEqual(ids);
  });
});

describe("an unknown driver", () => {
  const isFree = ({ contract }: Offer) => contract.price === undefined;
  const last = lastYear(raced("clio-cup", 1001), raced("mazda-mx5-cup", 2005));

  it("gets one seat for free, any of them, and buys the others", () => {
    for (const lastYear of [undefined, last]) {
      const free = new Set<string>();
      for (const seed of SEEDS) {
        const { offers } = winter({ seed, reputation: 29, last: lastYear });
        expect(offers.length).toBeGreaterThan(1);
        expect(offers.filter(isFree)).toHaveLength(1);
        free.add(offers.find(isFree)!.seriesId);
        for (const { contract } of offers) {
          expect(contract.rookie).toBe(true);
          expect([undefined, ROOKIE_SEAT_PRICE]).toContain(contract.price);
        }
      }
      expect(free.size).toBe(3);
    }
  });

  it("pays the normal price for a renewal above level 1, and still has a free seat", () => {
    for (const seed of SEEDS) {
      const { offers, prestige } = winter({
        seed,
        reputation: 25,
        last: lastYear(raced("bmw-m2-cup", 4001)),
      });
      const [renewal, ...others] = offers;
      expect(renewal?.contract).toMatchObject({
        level: 2,
        price: seatPriceOf(2, prestige["bmw-m2-cup"]!["Team 1"]!, 25),
      });
      expect(renewal?.contract.rookie).toBeUndefined();
      expect(others.filter(isFree)).toHaveLength(1);
    }
  });

  it("is known from reputation 30", () => {
    for (const seed of SEEDS)
      for (const { contract } of winter({ seed, reputation: 30, last })
        .offers) {
        expect(contract.rookie).toBeUndefined();
        if (contract.level === 1) expect(contract.price).toBeUndefined();
      }
  });
});

describe("the bonus for the target", () => {
  it("is one race of salary, for who has a salary", () => {
    const bonuses = new Set<number | undefined>();
    for (const [index, seed] of SEEDS.entries()) {
      const { offers } = winter({
        seed,
        reputation: 20 + (index % 81),
        last: lastYear(raced("clio-cup", 1001)),
      });
      for (const { contract } of offers) {
        const isHired = contract.price === undefined && !contract.rookie;
        expect(contract.targetBonus).toBe(
          isHired ? termsOf(contract).salary : undefined,
        );
        bonuses.add(contract.targetBonus);
      }
    }
    expect(bonuses).toContain(undefined);
    expect(bonuses).toContain(1500);
  });
});

describe("renewals", () => {
  const three = lastYear(
    raced("clio-cup", 1001),
    raced("mazda-mx5-cup", 2005),
    raced("porsche-944-turbo-cup", 3009),
  );

  it("renews first, on different dates", () => {
    for (const seed of SEEDS) {
      // 5 open series for 4 turns: two of them share one
      const { offers } = winter({ seed, reputation: 30, last: three });
      const renewals = offers.slice(0, 3);
      expect(renewals.map(({ contract }) => contract.liveryId)).toEqual([
        1001, 2005, 3009,
      ]);
      expect(offers.map(({ isRenewal }) => isRenewal === true)).toEqual(
        offers.map((_, index) => index < 3),
      );
      expect(new Set(renewals.map(({ turn }) => turn)).size).toBe(3);
      for (const { contract } of renewals)
        expect(contract.price).toBeUndefined();
    }
  });

  it("takes band and target from today's prestige", () => {
    const { offers } = winter({
      last: lastYear(raced("clio-cup", 1001)),
      prestige: clioPrestige(70, 10, 20, 30, 40, 50, 60, 80),
    });
    expect(offers[0]?.contract).toMatchObject({
      teamName: "Team 1",
      band: "strong",
      target: 5,
    });
  });

  it("does not renew below 40 of trust, after a withdrawal, or without the car", () => {
    const renewals = (
      championship: Championship,
      changes: Partial<Input> = {},
    ) =>
      winter({ last: lastYear(championship), ...changes }).offers.filter(
        ({ isRenewal }) => isRenewal,
      );
    expect(renewals(raced("clio-cup", 1001, TRUST_40))).toHaveLength(1);
    expect(renewals(raced("clio-cup", 1001, TRUST_39))).toEqual([]);
    expect(renewals({ ...raced("clio-cup", 1001), withdrawn: true })).toEqual(
      [],
    );
    expect(
      renewals(raced("clio-cup", 1001), { ownedCarIds: [1050, 2000] }),
    ).toEqual([]);
  });

  it("does not renew a livery that left the game", () => {
    const catalog = {
      ...careerCatalog,
      series: careerCatalog.series.map(({ id, seats }) => ({
        id,
        seats: seats.filter((seat) => seat.liveryId !== 1001),
      })),
    };
    const last = lastYear(raced("clio-cup", 1001));
    const { offers } = winter({ last }, catalog);
    expect(offers.some(({ isRenewal }) => isRenewal)).toBe(false);
  });

  it("renews in a level that has closed, and offers nothing else there", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const { offers } = winter({
        seed,
        reputation: 25,
        last: lastYear(raced("bmw-m2-cup", 4001)),
      });
      const closed = offers.filter(({ contract }) => contract.level === 2);
      expect(closed.map(({ isRenewal }) => isRenewal)).toEqual([true]);
    }
  });
});

describe("later winters", () => {
  const last = lastYear(raced("clio-cup", 1001));

  it("offers a seat of the highest open level", () => {
    const levels = (seed: string, reputation: number) =>
      winter({ seed, reputation, last }).offers.map(
        ({ contract }) => contract.level,
      );
    for (const seed of SEEDS) {
      // right after the renewal
      expect(levels(seed, 30)[1]).toBe(2);
      expect(levels(seed, 29)).not.toContain(2);
    }
  });

  it("offers a better team of a series raced last year", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const { offers } = winter({
        seed,
        reputation: 30,
        last,
        prestige: clioPrestige(40, 10, 45, 50, 55, 56, 90, 95),
      });
      expect(offers[2]).toMatchObject({
        seriesId: "clio-cup",
        contract: { teamName: "Team 5", band: "middle", target: 10 },
      });
      expect(offers[2]?.contract.price).toBeUndefined();
    }
  });

  it("does not offer a weaker team as the better one", () => {
    // Team 2 is within reach, but Team 3 and the others are not
    const prestige = clioPrestige(50, 40, 60, 90, 95, 95, 95, 95);
    const third = SEEDS.map(
      (seed) => winter({ seed, reputation: 30, last, prestige }).offers[2],
    );
    // As a better team it would always be there, right after the highest level
    expect(third.some((offer) => offer?.seriesId !== "clio-cup")).toBe(true);
  });

  it("never makes more than 6 offers, and always one", () => {
    for (const [index, seed] of SEEDS.entries()) {
      const { offers } = winter({ seed, reputation: index % 101, last });
      expect(offers.length).toBeGreaterThanOrEqual(1);
      expect(offers.length).toBeLessThanOrEqual(MAX_OFFERS);
    }
  });

  it("offers only cars the player owns", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      let last: Year | undefined;
      let prestige: Input["prestige"] = {};
      for (let number = 2027; number < 2032; number++) {
        const drawn = winter({
          seed,
          number,
          last,
          prestige,
          ownedCarIds: [1050],
        });
        expect(drawn.offers.length).toBeGreaterThan(0);
        for (const offer of drawn.offers)
          expect(seatOf(offer).carId).toBe(1050);
        prestige = drawn.prestige;
        const { liveryId } = drawn.offers.at(-1)!.contract;
        last = lastYear(
          raced("clio-cup", liveryId, number % 2 ? TRUST_60 : TRUST_39),
        );
      }
    }
  });

  it("never offers last year's team again, renewal aside", () => {
    for (const seed of SEEDS)
      for (const reputation of [20, 35]) {
        const { offers } = winter({
          seed,
          reputation,
          last: lastYear(raced("clio-cup", 1001, TRUST_39)),
        });
        const clio = offers.filter(({ seriesId }) => seriesId === "clio-cup");
        expect(teamsOf(clio)).not.toContain("Team 1");
      }
  });

  it("uses a family once, renewals aside", () => {
    const tcr = ["wtcr-2018", "wtcr-2019", "touring-cars-cup"];
    const catalog = catalogOf(["clio-cup", ...tcr]);
    for (const seed of SEEDS) {
      const { offers } = winter(
        {
          seed,
          reputation: 40,
          last: lastYear(raced("wtcr-2018", 2001, TRUST_60, catalog)),
        },
        catalog,
      );
      const [renewal, ...others] = offers;
      expect(renewal).toMatchObject({ seriesId: "wtcr-2018", isRenewal: true });
      expect(
        others.filter(({ seriesId }) => tcr.includes(seriesId)),
      ).toHaveLength(1);
      expect(
        others.filter(({ seriesId }) => seriesId === "clio-cup"),
      ).toHaveLength(1);
    }
  });

  it("looks first for dates that no offer has", () => {
    const level1 = SERIES.filter(({ level }) => level === 1);
    const catalog = catalogOf(level1.map(({ id }) => id));
    for (const seed of SEEDS) {
      const { offers } = winter(
        { seed, last: lastYear(raced("clio-cup", 1001, TRUST_39)) },
        catalog,
      );
      expect(offers).toHaveLength(MAX_OFFERS);
      // two series for each turn: 6 at random would often miss one
      expect(new Set(offers.map(({ turn }) => turn)).size).toBe(4);
    }
  });

  it("asks above level 1 what the reputation does not cover, and offers nothing beyond the reach", () => {
    let paid = 0;
    for (const [index, seed] of SEEDS.entries()) {
      const reputation = 30 + (index % 71);
      const { offers, prestige } = winter({
        seed,
        reputation,
        last: lastYear(raced("clio-cup", 1001), raced("bmw-m2-cup", 4001)),
      });
      for (const { seriesId, contract, isRenewal } of offers) {
        const value = prestige[seriesId]![contract.teamName]!;
        // A renewal too: the driver pays every year
        expect(contract.price).toBe(
          seatPriceOf(contract.level, value, reputation),
        );
        if (contract.level === 1) expect(contract.price).toBeUndefined();
        if (!isRenewal)
          expect(value).toBeLessThanOrEqual(
            reachOf(contract.level, reputation),
          );
        if (contract.price !== undefined) paid++;
      }
    }
    expect(paid).toBeGreaterThan(0);
  });

  it("offers one paid seat of the highest level, and free ones in the other series", () => {
    for (const seed of SEEDS) {
      const { offers } = winter({ seed, reputation: 30, last: lastYear() });
      expect(
        offers.map(({ contract }) => contract.price !== undefined),
      ).toEqual([true, false, false, false]);
    }
  });

  it("offers one free seat of the highest level that gives one, before the others", () => {
    const idsAt = (level: number, count: number) =>
      SERIES.filter((series) => series.level === level && !series.family)
        .slice(0, count)
        .map(({ id }) => id);
    const catalog = catalogOf([...idsAt(1, 4), ...idsAt(2, 4), ...idsAt(3, 2)]);
    for (const seed of SEEDS) {
      const { offers } = winter(
        { seed, reputation: 54, last: lastYear() },
        catalog,
      );
      const top = offers.slice(0, 2).map(({ contract }) => ({
        level: contract.level,
        isPaid: contract.price !== undefined,
      }));
      expect(top).toEqual([
        { level: 3, isPaid: true },
        { level: 3, isPaid: false },
      ]);
      expect(offers).toHaveLength(MAX_OFFERS);
    }
  });

  it("sells a better team below the highest level too", () => {
    const idAt = (level: number) =>
      SERIES.find((series) => series.level === level && !series.family)!.id;
    const [raced2, highest] = [idAt(2), idAt(3)];
    const catalog = catalogOf([idAt(1), raced2, highest]);
    // Reputation 38: at level 2 the reach is 51, without money 11
    const prestige = {
      [raced2]: clioPrestige(10, 30, 50, 90, 90, 90, 90, 90)["clio-cup"],
    };
    const { offers } = winter(
      {
        reputation: 38,
        last: lastYear(raced(raced2, 1001 + 1000, TRUST_60, catalog)),
        prestige,
      },
      catalog,
    );
    expect(
      offers.find((each) => each.seriesId === raced2 && !each.isRenewal)
        ?.contract,
    ).toMatchObject({ teamName: "Team 3", price: 30_700 });
  });

  it("offers a talented driver a free seat of the highest level that wants them", () => {
    const freeIn = (seed: string, reputation: number) =>
      winter({ seed, reputation, last }).offers.filter(
        ({ contract }) => contract.level === 2 && contract.price === undefined,
      );
    expect([freeReachOf(2, 37), freeReachOf(2, 38)]).toEqual([9, 11]);
    for (const seed of SEEDS) {
      expect(freeIn(seed, 37)).toEqual([]);
      expect(freeIn(seed, 38)).not.toEqual([]);
    }
  });

  it("does not offer two seats of the same driver in a series", () => {
    // the best team within reach is Team 2, liveries 1004 to 1006
    const twins = [1001, 1004, 1005];
    const catalog = {
      ...careerCatalog,
      series: careerCatalog.series.map(({ id, seats }) => ({
        id,
        seats: seats.map((seat) =>
          twins.includes(seat.liveryId)
            ? { ...seat, driverName: "Twin" }
            : seat,
        ),
      })),
    };
    for (const seed of SEEDS.slice(0, 50)) {
      const { offers } = winter(
        {
          seed,
          last,
          ownedCarIds: [1000],
          prestige: clioPrestige(10, 30, 20, 95, 95, 95, 95, 95),
        },
        catalog,
      );
      expect(offers.map(({ contract }) => contract.liveryId)).toEqual([
        1001, 1006,
      ]);
    }
  });
});

describe("when no team is interested", () => {
  const strong = {
    ownedCarIds: [1000],
    prestige: clioPrestige(90, 85, 80, 95, 10, 20, 30, 40),
  };

  it("offers a seat of the weakest team, in the first winter too", () => {
    const { offers } = winter(strong);
    expect(teamsOf(offers)).toEqual(["Team 3"]);
    expect(offers[0]?.contract.price).toBeUndefined();
  });

  it("offers it even if it is last year's team", () => {
    const last = lastYear(raced("clio-cup", 1007, TRUST_39));
    const { offers } = winter({ ...strong, last });
    expect(teamsOf(offers)).toEqual(["Team 3"]);
    expect(offers[0]?.isRenewal).toBeUndefined();
  });
});

describe("an offer without a price", () => {
  const nobody = lastYear();
  const isFree = ({ contract }: Offer) => contract.price === undefined;
  /** The Clio Cup, where the cars of some liveries are the only ones of their model. */
  const withOwnCar = (liveryIds: number[], driverName?: string) => ({
    ...careerCatalog,
    series: careerCatalog.series.map(({ id, seats }) => ({
      id,
      seats: seats.map((seat) =>
        liveryIds.includes(seat.liveryId)
          ? { ...seat, carId: 1, driverName: driverName ?? seat.driverName }
          : seat,
      ),
    })),
  });
  // At reputation 0 the reach is -5: no team wants the driver
  const poor = {
    reputation: 0,
    ownedCarIds: [1],
    prestige: clioPrestige(10, 20, 30, 40, 50, 60, 70, 80),
  };

  it("is there every winter", () => {
    const reputations = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 40, 60, 80, 100];
    for (const seed of SEEDS)
      for (const reputation of reputations)
        for (const last of [undefined, nobody]) {
          const { offers } = winter({ seed, reputation, last });
          expect(offers.some(isFree)).toBe(true);
          expect(offers.length).toBeLessThanOrEqual(last ? MAX_OFFERS : 8);
        }
  });

  it("comes from the weakest team when all the others ask for money", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const { offers } = winter({
        seed,
        reputation: 30,
        last: nobody,
        ownedCarIds: [1000, 1050, 4000, 4050],
        prestige: clioPrestige(70, 60, 80, 90, 95, 95, 95, 95),
      });
      expect(
        offers.filter(isFree).map(({ contract }) => contract.teamName),
      ).toEqual(["Team 2"]);
      expect(offers.length).toBeGreaterThan(1);
    }
  });

  it("gives equal teams the same chance, whatever their cars", () => {
    // one car in Team 1, three in Team 2: by seat it would be 50 times in 200
    const catalog = withOwnCar([1001, 1004, 1005, 1006]);
    const first = SEEDS.filter(
      (seed) =>
        winter(
          {
            ...poor,
            seed,
            prestige: clioPrestige(90, 90, 95, 95, 95, 95, 95, 95),
          },
          catalog,
        ).offers[0]?.contract.teamName === "Team 1",
    );
    expect(first.length).toBeGreaterThan(75);
    expect(first.length).toBeLessThan(125);
  });
});

describe("grids and dates", () => {
  const last = lastYear(raced("clio-cup", 1001), raced("mazda-mx5-cup", 2001));

  it("gives the offers of a series the same grid, and puts them on it", () => {
    let shared = 0;
    for (const seed of SEEDS) {
      const { offers } = winter({ seed, reputation: 35, last });
      for (const offer of offers) {
        expect(offer.grid).toHaveLength(24);
        expect(offer.grid).toContain(offer.contract.liveryId);
        const twin = offers.find(
          (other) => other !== offer && other.seriesId === offer.seriesId,
        );
        if (!twin) continue;
        shared++;
        expect(twin).toMatchObject({
          grid: offer.grid,
          turn: offer.turn,
          rounds: offer.rounds,
        });
        expect(twin.contract.liveryId).not.toBe(offer.contract.liveryId);
      }
    }
    expect(shared).toBeGreaterThan(0);
  });

  it("puts every offer on the grid of a series with more than 24 cars", () => {
    const catalog = {
      ...careerCatalog,
      series: careerCatalog.series.map(({ id, seats }) => ({
        id,
        seats: [
          ...seats,
          ...seats.map((seat) => ({
            ...seat,
            liveryId: seat.liveryId + 100,
            driverName: `Other ${seat.liveryId}`,
          })),
        ],
      })),
    };
    for (const seed of SEEDS.slice(0, 50))
      for (const offer of winter({ seed, last }, catalog).offers) {
        expect(offer.grid).toHaveLength(24);
        expect(offer.grid).toContain(offer.contract.liveryId);
      }
  });

  it("asks less on a small grid", () => {
    const catalog = {
      ...careerCatalog,
      series: careerCatalog.series.map(({ id, seats }) => ({
        id,
        seats: seats.slice(0, 18),
      })),
    };
    const [offer] = winter({}, catalog).offers;
    expect(offer?.grid).toHaveLength(18);
    expect(offer?.contract).toMatchObject({ band: "weak", target: 12 });
  });

  it("gives series with the same turn the same dates, and others none in common", () => {
    const catalog = catalogOf(
      SERIES.filter(({ level }) => level === 1).map(({ id }) => id),
    );
    for (const seed of SEEDS.slice(0, 50)) {
      const { offers } = winter({ seed }, catalog);
      for (const a of offers) {
        expect(a.rounds).toHaveLength(8);
        for (const b of offers) {
          const common = datesOf(a).filter((date) => datesOf(b).includes(date));
          expect(common).toEqual(a.turn === b.turn ? datesOf(a) : []);
        }
      }
    }
  });

  it("races only on the tracks the player owns", () => {
    const { offers } = winter({ ownedTrackIds: [100, 101], last });
    for (const { rounds } of offers)
      for (const { layoutId } of rounds)
        expect([200, 201, 202, 203]).toContain(layoutId);
  });

  it("draws the same winter for the same seed", () => {
    const input: Input = {
      seed: "seed",
      number: 2028,
      reputation: 35,
      ownedCarIds: [1000, 1050, 2000, 4000],
      ownedTrackIds: [104, 101, 102, 103, 100],
      prestige: clioPrestige(10, 20, 30, 40, 50, 60, 70),
      last,
    };
    const before = structuredClone(input);
    const drawn = drawWinter(input, careerCatalog);
    expect(input).toEqual(before);
    expect(drawWinter(before, careerCatalog)).toEqual(drawn);
    const { offers } = winter({ ...input, seed: "other" });
    expect(offers).not.toEqual(drawn.offers);
    const nextYear = winter({ ...input, number: 2029 });
    expect(nextYear.offers).not.toEqual(drawn.offers);
    expect(nextYear.prestige).toEqual(drawn.prestige);
  });
});
