import { expect, it } from "vitest";
import { createRng, shuffle } from "./random";

const draw = (key: string) => {
  const rng = createRng(key);
  return [rng(), rng(), rng()];
};

it("repeats the same numbers for the same key only", () => {
  expect(draw("a:offers:1")).toEqual(draw("a:offers:1"));
  expect(draw("a:offers:1")).not.toEqual(draw("a:offers:2"));
});

it("spreads the numbers evenly between 0 and 1", () => {
  const rng = createRng("even");
  const counts = new Array<number>(10).fill(0);
  for (let i = 0; i < 10_000; i++) counts[Math.floor(rng() * 10)]!++;
  expect(Math.min(...counts)).toBeGreaterThan(850);
  expect(Math.max(...counts)).toBeLessThan(1150);
});

it("shuffles a copy without losing items", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = shuffle(items, createRng("deck"));
  expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(shuffled).not.toEqual(items);
  expect(shuffled.toSorted((a, b) => a - b)).toEqual(items);
});
