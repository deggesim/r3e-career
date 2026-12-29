import { expect, it } from "vitest";
import { repairCost } from "./rules";

it("prices the hit recorded on 27 December 2026, and forgives less than 0.01", () => {
  const parts = {
    engine: 0.2832,
    transmission: 0.0374,
    aerodynamics: 1,
    suspension: 0.0099,
  };
  expect(repairCost({ parts, hits: 1 })).toBe(5019);
});
