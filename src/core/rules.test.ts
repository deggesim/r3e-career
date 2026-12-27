import { expect, it } from "vitest";
import { isAiTooStrong } from "./rules";

it("blames the AI level only when the easiest target was missed", () => {
  expect(isAiTooStrong(16, 17)).toBe(true);
  expect(isAiTooStrong(16, 16)).toBe(false);
  // A harder target can be missed with the right level: the next team asks for less
  expect(isAiTooStrong(10, 20)).toBe(false);
});
