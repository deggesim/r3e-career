import { expect, it } from "vitest";
import { readCareerCatalog } from "../src/core/catalog";
import { SERIES } from "../src/core/series";
import { findGame, findSteamFolders } from "../src/main/gameFiles";

// Needs the installed game: `npm run game-check`, never in CI
it("has every series of the ladder in the installed game", async () => {
  const { game, searched } = await findGame(
    await findSteamFolders(),
    process.env.RACEROOM_FOLDER,
  );
  expect(game, `RaceRoom not found in ${searched.join(", ")}`).toBeDefined();
  const catalog = readCareerCatalog(game!.dataText, SERIES);
  expect(catalog, "r3e-data.json is not readable").not.toBeNull();
  const found = new Set(catalog!.series.map(({ id }) => id));
  const missing = SERIES.filter(({ id }) => !found.has(id)).map(({ id }) => id);
  console.log(
    `${found.size} of ${SERIES.length} series, ${catalog!.tracks.length} tracks`,
  );
  expect(missing, "series missing from the game").toEqual([]);
});
