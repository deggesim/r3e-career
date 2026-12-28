import { expect, it } from "vitest";
import { careerCatalog } from "./fixtures";
import { ownsCarOf } from "./ownership";

it("knows in which levels the player can race", () => {
  // One car of the BMW M2 Cup, a level 2 series, and one that the game does not have
  const owned = [4050, 9999];
  expect(ownsCarOf(1, owned, careerCatalog)).toBe(false);
  expect(ownsCarOf(2, owned, careerCatalog)).toBe(true);
  expect(ownsCarOf(2, [], careerCatalog)).toBe(false);
});
