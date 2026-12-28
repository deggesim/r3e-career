import { describe, expect, it } from "vitest";
import {
  bandOf,
  isOpen,
  LEVELS,
  reachOf,
  reputationAfter,
  reputationGain,
  seatPriceOf,
  targetOf,
  termsOf,
} from "./ladder";
import type { Level } from "./series";

describe("ladder", () => {
  it("reaches weak teams when a level opens and the best 30 points later", () => {
    expect(
      [1, 2, 3, 4, 5].map((l) =>
        reachOf(l as Level, LEVELS[l as Level].opensAt),
      ),
    ).toEqual([35, 35, 35, 35, 35]);
    expect(reachOf(5, 100)).toBe(95);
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

  it("stops a gain at the ceiling, never a loss", () => {
    expect(reputationGain(1, 25, 40)).toBe(5);
    expect(reputationGain(1, 25, 60)).toBe(0);
    expect(reputationGain(1, -10, 60)).toBe(-10);
  });

  it("moves by the average of the championships", () => {
    expect(reputationAfter(20, [15, 6, -3])).toBe(26);
    expect(reputationAfter(20, [])).toBe(20);
    expect(reputationAfter(3, [-10])).toBe(0);
  });
});
