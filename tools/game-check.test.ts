import { expect, it } from "vitest";
import { SERIES } from "../src/core/series";
import { meanCorrelation, readInstalledCatalog } from "./careerSimulation";

// Needs the installed game: `npm run game-check`, never in CI
it("has every series of the ladder in the installed game", async () => {
  const { series, tracks } = await readInstalledCatalog();
  const found = new Set(series.map(({ id }) => id));
  const missing = SERIES.filter(({ id }) => !found.has(id)).map(({ id }) => id);
  console.log(
    `${found.size} of ${SERIES.length} series, ${tracks.length} tracks`,
  );
  expect(missing, "series missing from the game").toEqual([]);
});

it("simulates MIXED rivals as unequal as the real ones", () => {
  const correlation = meanCorrelation();
  console.log(`MIXED rivals: correlation ${correlation.toFixed(2)}`);
  expect(correlation).toBeGreaterThan(0.3);
  expect(correlation).toBeLessThan(0.5);
});
