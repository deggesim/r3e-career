import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gameDataText } from "../core/fixtures";
import type { AppCommand, AppState } from "../shared/contracts";
import { createAppHost } from "./appHost";

let root: string;
let states: AppState[];

const install = async (folder: string, text = gameDataText()) => {
  const data = path.join(root, folder, "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(path.join(data, "r3e-data.json"), text);
};

const createHost = (chosen?: string) =>
  createAppHost({
    settingsFile: path.join(root, "settings.json"),
    findSteamFolders: async () => [path.join(root, "steam")],
    chooseFolder: async () => chosen && path.join(root, chosen),
    onState: (state) => states.push(state),
  });

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
  states = [];
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe("app host", () => {
  it("is ready for a new career when the game is found", async () => {
    await install("steam/steamapps/common/RaceRoom Racing Experience");
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      catalog: { seriesName: "Renault Clio Cup" },
    });
  });

  it("uses the folder chosen by the player and remembers it", async () => {
    await install("mine");
    const host = createHost("mine");
    expect(await host.getState()).toMatchObject({ status: "game-not-found" });
    expect(await host.handle({ type: "locate-game" })).toEqual({ ok: true });
    expect(states).toMatchObject([{ status: "no-career" }]);
    expect(await createHost().getState()).toMatchObject({
      status: "no-career",
      gameFolder: path.join(root, "mine"),
    });
  });

  it("explains a wrong folder and changes nothing", async () => {
    const host = createHost("wrong");
    const result = await host.handle({ type: "locate-game" });
    expect(result).toMatchObject({ ok: false });
    expect(states).toEqual([]);
  });

  it("does nothing when the player cancels", async () => {
    expect(await createHost().handle({ type: "locate-game" })).toEqual({
      ok: true,
    });
    expect(states).toEqual([]);
  });

  it("finds a game installed while the app is open", async () => {
    const host = createHost();
    await host.getState();
    await install("steam/steamapps/common/RaceRoom Racing Experience");
    await host.handle({ type: "search-again" });
    expect(states).toMatchObject([{ status: "no-career" }]);
  });

  it.each([
    ["without the series", gameDataText(1)],
    ["with an unreadable data file", "{"],
  ])("asks to update a game %s", async (_case, text) => {
    await install("steam/steamapps/common/RaceRoom Racing Experience", text);
    expect(await createHost().getState()).toMatchObject({
      status: "game-outdated",
    });
  });

  it("refuses commands it does not know", async () => {
    expect(
      await createHost().handle({
        type: "format-disk",
      } as unknown as AppCommand),
    ).toMatchObject({ ok: false });
  });
});
