import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findGame } from "./gameFiles";

let root: string;

const at = (...parts: string[]) => path.join(root, ...parts);
const inLibrary = (library: string) =>
  at(library, "steamapps", "common", "RaceRoom Racing Experience");

const install = async (gameFolder: string, text: string) => {
  const folder = path.join(gameFolder, "Game", "GameData", "General");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "r3e-data.json"), text);
};

const listLibraries = async (steam: string, ...libraries: string[]) => {
  await mkdir(at(steam, "steamapps"), { recursive: true });
  const entries = libraries.map((library, index) => {
    const escaped = at(library).replaceAll("\\", "\\\\");
    return `\t"${index}"\n\t{\n\t\t"path"\t\t"${escaped}"\n\t\t"label"\t\t""\n\t}`;
  });
  await writeFile(
    at(steam, "steamapps", "libraryfolders.vdf"),
    `"libraryfolders"\n{\n${entries.join("\n")}\n}\n`,
  );
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe("findGame", () => {
  it("finds the game in Steam's own folder", async () => {
    await install(inLibrary("steam"), "data");
    const { game } = await findGame([at("steam")]);
    expect(game).toEqual({ folder: inLibrary("steam"), dataText: "data" });
  });

  it("finds the game in a library on another drive", async () => {
    await listLibraries("steam", "steam", "games");
    await install(inLibrary("games"), "data");
    const { game } = await findGame([at("steam")]);
    expect(game?.folder).toBe(inLibrary("games"));
  });

  it("prefers the folder chosen by the player", async () => {
    await install(inLibrary("steam"), "steam copy");
    await install(at("mine"), "my copy");
    const { game } = await findGame([at("steam")], at("mine"));
    expect(game?.dataText).toBe("my copy");
  });

  it("goes back to Steam when the chosen folder is gone", async () => {
    await install(inLibrary("steam"), "data");
    const { game } = await findGame([at("steam")], at("deleted"));
    expect(game?.folder).toBe(inLibrary("steam"));
  });

  it("tells where it looked, once per folder", async () => {
    await listLibraries("steam", "steam", "games");
    const { game, searched } = await findGame([at("steam")]);
    expect(game).toBeUndefined();
    expect(searched).toEqual([inLibrary("steam"), inLibrary("games")]);
  });
});
