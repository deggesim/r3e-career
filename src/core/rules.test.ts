import { describe, expect, it } from "vitest";
import { isAiTooStrong, repairCost, termsOf } from "./rules";

it("blames the AI level only when the easiest target was missed", () => {
  expect(isAiTooStrong(16, 17)).toBe(true);
  expect(isAiTooStrong(16, 16)).toBe(false);
  // A harder target can be missed with the right level: the next team asks for less
  expect(isAiTooStrong(10, 20)).toBe(false);
});

describe("termsOf", () => {
  it.each([
    [16, 1500, 0.5],
    [10, 2500, 0.3],
    [5, 4000, 0.1],
  ])("pays by target: top %i", (target, salary, repairShare) => {
    const contract = { teamName: "Team 1", liveryId: 1, target };
    expect(termsOf(contract)).toEqual({ salary, repairShare });
    // Who buys the seat gets no salary
    expect(termsOf({ ...contract, price: 1500 })).toEqual({
      salary: 0,
      repairShare,
    });
  });
});

it("prices the hit recorded on 27 December 2026, and forgives less than 0.01", () => {
  const parts = {
    engine: 0.2832,
    transmission: 0.0374,
    aerodynamics: 1,
    suspension: 0.0099,
  };
  expect(repairCost({ parts, hits: 1 })).toBe(5019);
});
