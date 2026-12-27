import { describe, expect, it } from "vitest";
import type { CareerEvent, CareerFile } from "./career";
import type { Damage } from "./damage";
import { applyEvent, createCareer } from "./engine";
import { raceResult, testCatalog } from "./fixtures";
import { createRng, shuffle } from "./random";
import type { RaceReport } from "./raceReport";
import {
  balanceOf,
  debriefsOf,
  nextRoundOf,
  seasonOf,
  standingsOf,
  trustOf,
  wasDebtCleared,
} from "./season";

const LIVERIES = testCatalog.seats.map(({ liveryId }) => liveryId);

const newCareer = (seed = "seed"): CareerFile =>
  createCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed,
      driverName: "Ada Berg",
      seriesId: "clio-cup",
      ownedTrackIds: testCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    testCatalog,
  );

const play = (career: CareerFile, ...events: CareerEvent[]): CareerFile =>
  events.reduce(
    (current, event) => applyEvent(current, event, testCatalog),
    career,
  );

/** Signed, AI level chosen, ready for the first race. */
const started = (seed?: string): CareerFile => {
  const career = newCareer(seed);
  return play(
    career,
    { type: "contract-accepted", liveryId: career.season.offers[0]!.liveryId },
    { type: "ai-level-set", level: 95 },
  );
};

const playerOf = (career: CareerFile): number =>
  career.season.contract!.liveryId;

/** Everybody else keeps the order of the entry list. */
const finishAt = (career: CareerFile, position: number): RaceReport => {
  const order = LIVERIES.filter((livery) => livery !== playerOf(career));
  order.splice(position - 1, 0, playerOf(career));
  return raceResult(order, playerOf(career));
};

const race = (
  career: CareerFile,
  report: RaceReport,
  damage?: Damage,
): CareerFile => {
  const round = nextRoundOf(career.season);
  return play(
    career,
    { type: "race-launched", round, atMs: 1000 },
    { type: "result-accepted", round, report, damage },
  );
};

const damageOf = (engine: number): Damage => ({
  parts: { engine, transmission: 0, aerodynamics: 0, suspension: 0 },
  hits: 1,
});

/** As in a timed race: only the player has no race time. */
const leave = (career: CareerFile, laps: number): RaceReport => ({
  ...finishAt(career, 12),
  entries: finishAt(career, 12).entries.map((entry) =>
    entry.userId ? { ...entry, raceTimeMs: undefined, laps } : entry,
  ),
});

const playSeason = (
  career: CareerFile,
  position: number,
  damage?: Damage,
): CareerFile => {
  let current = career;
  while (current.season.phase === "racing")
    current = race(current, finishAt(current, position), damage);
  return current;
};

/** The first offer, for a price. */
const selling = (price: number): CareerFile => {
  const career = newCareer();
  const [offer, ...others] = career.season.offers;
  const offers = [{ ...offer!, price }, ...others];
  return { ...career, season: { ...career.season, offers } };
};

describe("a new career", () => {
  it("starts with offers, 8 rounds and a low reputation", () => {
    const { season, reputation, history } = newCareer();
    expect(season).toMatchObject({ number: 1, phase: "offers" });
    expect(season.offers.length).toBeGreaterThan(0);
    expect(season.rounds).toHaveLength(8);
    expect({ reputation, history }).toEqual({ reputation: 20, history: [] });
  });

  it("is the same for the same seed only", () => {
    expect(newCareer("a")).toEqual(newCareer("a"));
    expect(newCareer("a").season.rounds).not.toEqual(
      newCareer("b").season.rounds,
    );
  });
});

describe("a race", () => {
  it("moves trust by one point per place around the target, 8 at most", () => {
    const career = started();
    career.season.contract!.target = 10;
    const after = [7, 12, 1].reduce(
      (current, position) => race(current, finishAt(current, position)),
      career,
    );
    expect(debriefsOf(after.season)).toMatchObject([
      { position: 7, trustChange: 3, trust: 53 },
      { position: 12, trustChange: -2, trust: 51 },
      { position: 1, trustChange: 8, trust: 59 },
    ]);
  });

  it("can be cancelled and launched again", () => {
    const launched = play(started(), {
      type: "race-launched",
      round: 0,
      atMs: 1000,
    });
    expect(launched.season.rounds[0]).toMatchObject({
      status: "awaiting-result",
      attempts: 1,
      launchedAtMs: 1000,
    });
    const again = play(
      launched,
      { type: "race-cancelled", round: 0 },
      { type: "race-launched", round: 0, atMs: 2000 },
    );
    expect(again.season.rounds[0]).toMatchObject({
      status: "awaiting-result",
      attempts: 2,
      launchedAtMs: 2000,
    });
  });

  it("can be run again when the player leaves before completing a lap", () => {
    const career = started();
    const after = race(career, leave(career, 0));
    expect(after.season.rounds[0]).toEqual({
      layoutId: career.season.rounds[0]!.layoutId,
      status: "scheduled",
      attempts: 1,
    });
    expect(after.messages).toEqual([]);
    expect(nextRoundOf(after.season)).toBe(0);
  });

  it("keeps the damage of a race that counts", () => {
    const career = started();
    const finished = race(career, finishAt(career, 5), damageOf(0.5));
    expect(finished.season.rounds[0]?.damage).toEqual(damageOf(0.5));
    const falseStart = race(career, leave(career, 0), damageOf(0.5));
    expect(falseStart.season.rounds[0]).not.toHaveProperty("damage");
    // Not read: the save must not say that the car was intact
    const unread = race(career, finishAt(career, 5));
    expect(JSON.stringify(unread.season.rounds[0])).not.toContain("damage");
  });

  it.each([1, 9])(
    "counts as not classified when the player leaves after %i laps",
    (laps) => {
      const career = started();
      const after = race(career, leave(career, laps));
      expect(debriefsOf(after.season)).toMatchObject([
        { position: null, trustChange: -10, trust: 40 },
      ]);
      expect(after.messages[0]?.params).not.toHaveProperty("position");
    },
  );

  it("puts the player in their own car when they drove another one", () => {
    const career = started();
    const other = LIVERIES.find((livery) => livery !== playerOf(career))!;
    const after = race(
      career,
      raceResult(
        [other, ...LIVERIES.filter((livery) => livery !== other)],
        other,
      ),
    );
    expect(debriefsOf(after.season)[0]?.position).toBe(1);
  });

  it("writes to the player when trust falls below 40, once", () => {
    let career = started();
    for (let i = 0; i < 3; i++) career = race(career, leave(career, 5));
    expect(career.messages.map(({ kind }) => kind)).toEqual([
      "race-comment",
      "race-comment",
      "trust-low",
      "race-comment",
    ]);
    expect(new Set(career.messages.map(({ id }) => id)).size).toBe(4);
    const [first] = career.messages;
    expect(
      play(career, { type: "message-read", messageId: first!.id }).messages.map(
        ({ read }) => read,
      ),
    ).toEqual([true, false, false, false]);
  });
});

describe("a season", () => {
  it("ends after 8 races with a summary and a new reputation", () => {
    const career = playSeason(started(), 1);
    expect(career.season.phase).toBe("finished");
    expect(standingsOf(career.season)[0]).toMatchObject({
      liveryId: playerOf(career),
      points: 200,
    });
    // 15 for beating the target, 10 for the title
    expect(career.reputation).toBe(45);
    expect(career.history).toEqual([
      {
        number: 1,
        contract: career.season.contract,
        aiLevel: 95,
        finalPosition: 1,
        trust: 100,
        reputationAfter: 45,
        earnings: 32_000,
      },
    ]);
    expect(career.messages.at(-1)).toMatchObject({
      kind: "season-summary",
      params: { finalPosition: 1, reputationChange: 25 },
    });
  });

  it("is followed by another one with a new calendar and a renewal", () => {
    const first = playSeason(started(), 1);
    const second = play(first, { type: "next-season-started" });
    expect(second.season).toMatchObject({ number: 2, phase: "offers" });
    expect(second.season.offers[0]).toMatchObject({
      liveryId: playerOf(first),
    });
    expect(second.season.rounds.map(({ layoutId }) => layoutId)).not.toEqual(
      first.season.rounds.map(({ layoutId }) => layoutId),
    );
    expect(trustOf(second.season)).toBe(50);
  });

  it("can be opened again after the next one has started", () => {
    // Its summary has no races yet, as in a season finished by an older version of the app
    const first = playSeason(started(), 3, damageOf(0.1));
    expect(first.history[0]).not.toHaveProperty("rounds");
    expect(seasonOf(first, 1)).toBe(first.season);
    const second = play(first, { type: "next-season-started" });
    const past = seasonOf(second, 1)!;
    expect(past.phase).toBe("finished");
    expect(standingsOf(past)).toEqual(standingsOf(first.season));
    expect(debriefsOf(past)).toEqual(debriefsOf(first.season));
    expect(seasonOf(second, 2)).toBe(second.season);
    expect(seasonOf(second, 3)).toBeUndefined();
    // Left behind by a version of the app that did not keep the races
    const history = second.history.map((past) => ({
      ...past,
      rounds: undefined,
    }));
    expect(seasonOf({ ...second, history }, 1)).toBeUndefined();
  });
});

it("keeps the reputation at 100 for a player who always wins", () => {
  let career = started();
  for (let season = 1; season <= 5; season++) {
    career = play(playSeason(career, 1), { type: "next-season-started" });
    const [offer] = career.season.offers;
    career = play(
      career,
      { type: "contract-accepted", liveryId: offer!.liveryId },
      { type: "ai-level-set", level: 95 },
    );
  }
  expect(career.reputation).toBe(100);
});

describe("money", () => {
  it("starts with 5,000 and grows with the season", () => {
    expect(newCareer().balance).toBe(5000);
    const career = playSeason(started(), 1);
    // 8 salaries of 1,500 and 8 prizes of 2,500
    expect(career.balance).toBe(37_000);
    expect(balanceOf(career)).toBe(37_000);
    expect(wasDebtCleared(career)).toBe(false);
  });

  it("clears a debt at the end of the season, and says so", () => {
    const career = playSeason(started(), 12, damageOf(1));
    // Each race: 1,500 of salary, half of an engine
    expect(career.history[0]?.earnings).toBe(-28_000);
    expect(career.balance).toBe(0);
    expect(wasDebtCleared(career)).toBe(true);
    const next = play(career, { type: "next-season-started" });
    expect(balanceOf(next)).toBe(0);
    expect(wasDebtCleared(next)).toBe(false);
  });

  it("sells a seat to a driver who can just pay it", () => {
    const career = selling(5000);
    const { liveryId } = career.season.offers[0]!;
    const signed = play(career, { type: "contract-accepted", liveryId });
    expect(balanceOf(signed)).toBe(0);
  });

  it("does not count a paid seat among the teams that want the driver", () => {
    // A reputation of 45 after a won season: a team up to 85 sells a seat
    const next = play(playSeason(started(), 1), {
      type: "next-season-started",
    });
    const { offers } = next.season;
    expect(offers.filter(({ price }) => price !== undefined)).toHaveLength(1);
    expect(next.messages.at(-1)).toMatchObject({
      kind: "offers-open",
      params: { offers: offers.length - 1 },
    });
  });
});

describe("illegal events", () => {
  const report = raceResult(LIVERIES, 1);
  const launched = play(started(), {
    type: "race-launched",
    round: 0,
    atMs: 1000,
  });
  const twoResults = race(
    race(started(), finishAt(started(), 5)),
    finishAt(started(), 5),
  );

  it.each<[string, CareerFile, CareerEvent]>([
    [
      "a contract that is not on offer",
      newCareer(),
      { type: "contract-accepted", liveryId: 999 },
    ],
    [
      "a seat that costs more than the driver has",
      selling(5001),
      {
        type: "contract-accepted",
        liveryId: selling(5001).season.offers[0]!.liveryId,
      },
    ],
    [
      "a second contract",
      started(),
      {
        type: "contract-accepted",
        liveryId: started().season.contract!.liveryId,
      },
    ],
    [
      "an AI level before the contract",
      newCareer(),
      { type: "ai-level-set", level: 95 },
    ],
    [
      "an AI level out of range",
      started(),
      { type: "ai-level-set", level: 121 },
    ],
    ["half an AI level", started(), { type: "ai-level-set", level: 95.5 }],
    [
      "an AI level after two results",
      twoResults,
      { type: "ai-level-set", level: 95 },
    ],
    [
      "a race without a contract",
      newCareer(),
      { type: "race-launched", round: 0, atMs: 1 },
    ],
    [
      "a race without an AI level",
      play(newCareer(), {
        type: "contract-accepted",
        liveryId: newCareer().season.offers[0]!.liveryId,
      }),
      { type: "race-launched", round: 0, atMs: 1 },
    ],
    [
      "a race out of order",
      started(),
      { type: "race-launched", round: 1, atMs: 1 },
    ],
    [
      "a race launched twice",
      launched,
      { type: "race-launched", round: 0, atMs: 1 },
    ],
    [
      "a race cancelled before the launch",
      started(),
      { type: "race-cancelled", round: 0 },
    ],
    [
      "a result nobody is waiting for",
      started(),
      { type: "result-accepted", round: 0, report },
    ],
    [
      "a result for a finished round",
      twoResults,
      { type: "result-accepted", round: 0, report },
    ],
    [
      "a new season during a season",
      started(),
      { type: "next-season-started" },
    ],
    [
      "a race after the season",
      playSeason(started(), 5),
      { type: "race-launched", round: 7, atMs: 1 },
    ],
  ])("refuses %s", (_, career, event) => {
    const before = JSON.stringify(career);
    expect(() => play(career, event)).toThrow("Illegal career event");
    expect(JSON.stringify(career)).toBe(before);
  });
});

it("stays consistent for hundreds of random careers", () => {
  for (let i = 0; i < 300; i++) {
    const rng = createRng(`random career ${i}`);
    let career = newCareer(`career ${i}`);
    for (let season = 1; season <= 4; season++) {
      const balance = balanceOf(career);
      expect(balance).toBeGreaterThanOrEqual(0);
      const offer = shuffle(career.season.offers, rng).find(
        ({ price = 0 }) => price <= balance,
      )!;
      career = play(
        career,
        { type: "contract-accepted", liveryId: offer.liveryId },
        { type: "ai-level-set", level: 95 },
      );
      while (career.season.phase === "racing") {
        const report =
          rng() < 0.1
            ? leave(career, Math.floor(rng() * 10))
            : raceResult(shuffle(LIVERIES, rng), playerOf(career));
        career = race(career, report);
        expect(trustOf(career.season)).toBeGreaterThanOrEqual(0);
        expect(trustOf(career.season)).toBeLessThanOrEqual(100);
      }
      expect(career.history).toHaveLength(season);
      expect(career.history.at(-1)!.finalPosition).toBeGreaterThanOrEqual(1);
      expect(career.reputation).toBeGreaterThanOrEqual(0);
      expect(career.reputation).toBeLessThanOrEqual(100);
      expect(new Set(career.messages.map(({ id }) => id)).size).toBe(
        career.messages.length,
      );
      // The save file loses nothing
      expect(JSON.parse(JSON.stringify(career))).toEqual(career);
      career = play(career, { type: "next-season-started" });
      expect(career.season.offers.length).toBeGreaterThanOrEqual(1);
      expect(
        new Set(career.season.offers.map(({ liveryId }) => liveryId)).size,
      ).toBe(career.season.offers.length);
    }
  }
});
