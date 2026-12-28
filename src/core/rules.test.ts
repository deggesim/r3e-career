import { expect, it } from "vitest";
import { livingCostsOf, repairCost } from "./rules";

it("prices the hit recorded on 27 December 2026, and forgives less than 0.01", () => {
  const parts = {
    engine: 0.2832,
    transmission: 0.0374,
    aerodynamics: 1,
    suspension: 0.0099,
  };
  expect(repairCost({ parts, hits: 1 })).toBe(5019);
});

it.each([
  [0, 0],
  [30_000, 0],
  [30_001, 0],
  [120_000, 31_500],
  [1_000_000, 339_500],
])("takes the living costs of a balance of %i", (balance, costs) => {
  expect(livingCostsOf(balance)).toBe(costs);
});
