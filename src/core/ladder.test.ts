import { describe, expect, it } from "vitest";
import {
  bandOf,
  isOpen,
  LEVELS,
  reachOf,
  reputationAfter,
  reputationChangeOf,
  reputationGain,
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
    expect(seatPriceOf(2, 40, 30)).toBe(11_250);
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
  expect(amounts("weak", 1)).toEqual([1500, 2000, 1000]);
  expect(amounts("middle", 2)).toEqual([2250, 3000, 3000]);
  expect(amounts("strong", 5)).toEqual([6000, 8000, 12_000]);
});
