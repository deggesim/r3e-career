import { describe, expect, it } from "vitest";
import {
  bandOf,
  freeReachOf,
  isOpen,
  isUnknown,
  LEVELS,
  PRESTIGE,
  reachOf,
  reputationAfter,
  reputationChangeOf,
  reputationGain,
  seatKindOf,
  seatPriceOf,
  SPONSOR_GOALS,
  sponsorAmountOf,
  targetOf,
  termsOf,
  type Band,
} from "./ladder";
import type { Level } from "./series";

describe("ladder", () => {
  it("reaches weak teams when a level opens and the best later", () => {
    expect(
      [1, 2, 3, 4, 5].map((l) =>
        reachOf(l as Level, LEVELS[l as Level].opensAt),
      ),
    ).toEqual([35, 35, 35, 35, 35]);
    // 30 points later, but level 5 opens at 82 and has only 18
    expect([1, 2, 3, 4].map((l) => reachOf(l as Level, 0))).toEqual([
      -5, -25, -41, -75,
    ]);
    expect(reachOf(4, 85)).toBe(95);
    expect([82, 83, 91, 100].map((value) => reachOf(5, value))).toEqual([
      35, 38, 65, 95,
    ]);
    expect(isOpen(1, 0)).toBe(true);
    expect([isOpen(2, 29), isOpen(2, 30)]).toEqual([false, true]);
  });

  it("splits teams into bands by prestige", () => {
    expect([39, 40, 69, 70].map(bandOf)).toEqual([
      "weak",
      "middle",
      "middle",
      "strong",
    ]);
  });

  it("lowers the target on a small grid", () => {
    const targets = (cars: number) =>
      (["weak", "middle", "strong"] as const).map((band) =>
        targetOf(band, cars),
      );
    expect(targets(24)).toEqual([16, 10, 5]);
    expect(targets(20)).toEqual([13, 8, 4]);
    expect(targets(16)).toEqual([11, 7, 3]);
  });

  it("pays by band and level", () => {
    expect(termsOf({ band: "weak", level: 1 })).toEqual({
      salary: 1500,
      repairShare: 0.5,
    });
    expect(termsOf({ band: "middle", level: 2 })).toEqual({
      salary: 3750,
      repairShare: 0.3,
    });
    expect(termsOf({ band: "strong", level: 5 })).toEqual({
      salary: 16000,
      repairShare: 0.1,
    });
    expect(termsOf({ band: "weak", level: 3, price: 1 }).salary).toBe(0);
  });

  it("pays no salary to an unknown driver, who pays half of the repairs in any team", () => {
    for (const band of ["weak", "middle", "strong"] as const)
      expect(termsOf({ band, level: 1, rookie: true })).toEqual({
        salary: 0,
        repairShare: 0.5,
      });
  });

  it("knows a driver from the reputation that opens level 2", () => {
    expect([0, 29, 30, 100].map(isUnknown)).toEqual([true, true, false, false]);
  });

  it("hires without money only a driver with much more reputation than the level asks", () => {
    const hires = (level: Level, reputation: number) =>
      freeReachOf(level, reputation) >= PRESTIGE.min;
    expect([45, 0].map((value) => freeReachOf(1, value))).toEqual(
      [45, 0].map((value) => reachOf(1, value)),
    );
    expect(
      (
        [
          [2, 38],
          [3, 46],
          [4, 63],
          [5, 87],
        ] as const
      ).map(([level, from]) => [hires(level, from - 1), hires(level, from)]),
    ).toEqual(Array(4).fill([false, true]));
    // The most that the level below can give: only the way into level 3 can be free
    expect(
      ([2, 3, 4, 5] as const).map((level) =>
        hires(level, LEVELS[(level - 1) as Level].ceiling),
      ),
    ).toEqual([false, true, false, false]);
  });

  it("prices a seat by what is missing, and never in level 1", () => {
    expect(seatPriceOf(1, 95, 0)).toBeUndefined();
    expect(seatPriceOf(2, 10, 30)).toBe(11_800);
    expect(seatPriceOf(3, 35, 38)).toBe(42_000);
    expect(seatPriceOf(5, 35, 82)).toBe(84_000);
    // At reputation 54 the reach without money is 27
    expect(seatPriceOf(3, 27, 54)).toBeUndefined();
    expect(seatPriceOf(3, 28, 54)).toBe(1100);
  });

  it("judges the average place, and adds 10 for the title", () => {
    expect(reputationChangeOf(10, 7, false)).toBe(6);
    expect(reputationChangeOf(10, 7, true)).toBe(16);
    // Rounded after computing: 2 × 0.375 is 0.75
    expect(reputationChangeOf(10, 9.625, false)).toBe(1);
    expect(reputationChangeOf(10, 10.625, false)).toBe(-1);
    expect(reputationChangeOf(16, 1, true)).toBe(25);
    expect(reputationChangeOf(5, 20, false)).toBe(-10);
  });

  it("stops a gain at the ceiling, never a loss", () => {
    expect(reputationGain(1, 25, 32)).toBe(5);
    expect(reputationGain(1, 25, 60)).toBe(0);
    expect(reputationGain(1, -10, 60)).toBe(-10);
  });

  it("moves by the average of the championships", () => {
    expect(reputationAfter(20, [15, 6, -3])).toBe(26);
    expect(reputationAfter(20, [])).toBe(20);
    expect(reputationAfter(3, [-10])).toBe(0);
  });
});

it("pays a sponsor by goal, band and level", () => {
  const amounts = (band: Band, level: Level) =>
    SPONSOR_GOALS.map((goal) => sponsorAmountOf({ band, level }, goal));
  expect(amounts("weak", 1)).toEqual([500, 2000, 1000, 6000]);
  expect(amounts("middle", 2)).toEqual([750, 3000, 3750, 9000]);
  expect(amounts("strong", 5)).toEqual([2000, 8000, 16_000, 24_000]);
});

it("tells apart the seat with a salary, the free one and the one to pay for", () => {
  expect(seatKindOf({})).toBe("salaried");
  expect(seatKindOf({ rookie: true })).toBe("free");
  expect(seatKindOf({ price: 6000 })).toBe("paid");
  expect(seatKindOf({ price: 2500, rookie: true })).toBe("paid");
});
