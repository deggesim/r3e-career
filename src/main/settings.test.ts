import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { loadSettings, saveSettings, updateSettings } from "./settings";

let folder: string;
let file: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
  file = path.join(folder, "settings.json");
});

afterEach(() => rm(folder, { recursive: true, force: true }));

it("reads back what it saved and leaves no temporary file", async () => {
  await saveSettings(file, { gameFolder: "old" });
  await saveSettings(file, { gameFolder: "new" });
  expect(await loadSettings(file)).toEqual({ gameFolder: "new" });
  expect(await readdir(folder)).toEqual(["settings.json"]);
});

it("changes one setting and keeps the others", async () => {
  await saveSettings(file, { gameFolder: "game" });
  await updateSettings(file, { language: "it" });
  await updateSettings(file, { careerId: "id" });
  expect(await loadSettings(file)).toEqual({
    careerId: "id",
    gameFolder: "game",
    language: "it",
  });
});

it("starts empty when there is no file", async () => {
  expect(await loadSettings(file)).toEqual({});
});

it.each([
  "{",
  "null",
  "[]",
  '{"gameFolder":5}',
  '{"language":"xx"}',
  '{"careerId":5}',
])("ignores damaged settings: %s", async (text) => {
  await writeFile(file, text);
  expect(await loadSettings(file)).toEqual({});
});
