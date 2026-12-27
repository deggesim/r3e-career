import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CareerFile } from "../core/career";
import { createCareer } from "../core/engine";
import { testCatalog } from "../core/fixtures";
import { archiveCareer, loadCareer, saveCareer } from "./careerFile";

let folder: string;

const career = (driverName = "Ada Berg"): CareerFile =>
  createCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed: "seed",
      driverName,
      seriesId: "clio-cup",
      ownedTrackIds: testCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    testCatalog,
  );

const file = (name: string) => path.join(folder, name);

/** As version 0.1 wrote it: no balance. JSON leaves out what is undefined. */
const oldSave = (): string =>
  JSON.stringify({ ...career("Old"), schemaVersion: 1, balance: undefined });

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
});

afterEach(() => rm(folder, { recursive: true, force: true }));

describe("career file", () => {
  it("finds no career in an empty folder", async () => {
    expect(await loadCareer(folder)).toEqual({ kind: "none" });
  });

  it("reads back what it saved, and keeps the previous save as backup", async () => {
    await saveCareer(folder, career("First"));
    await saveCareer(folder, career("Second"));
    expect(await loadCareer(folder)).toEqual({
      kind: "career",
      career: career("Second"),
      fromBackup: false,
    });
    expect(JSON.parse(await readFile(file("career.bak.json"), "utf8"))).toEqual(
      career("First"),
    );
    expect((await readdir(folder)).sort()).toEqual([
      "career.bak.json",
      "career.json",
    ]);
  });

  it.each(["{", "null", '{"schemaVersion":1}', "{}"])(
    "uses the backup when the save is damaged: %s",
    async (text) => {
      await saveCareer(folder, career());
      await saveCareer(folder, career());
      await writeFile(file("career.json"), text);
      expect(await loadCareer(folder)).toEqual({
        kind: "career",
        career: career(),
        fromBackup: true,
      });
    },
  );

  it("never copies a damaged save over the backup", async () => {
    await saveCareer(folder, career("Good"));
    await saveCareer(folder, career("Good"));
    await writeFile(file("career.json"), "{");
    await saveCareer(folder, career("Next"));
    expect(JSON.parse(await readFile(file("career.bak.json"), "utf8"))).toEqual(
      career("Good"),
    );
  });

  it("tells when both the save and the backup are damaged", async () => {
    await writeFile(file("career.json"), "{");
    await writeFile(file("career.bak.json"), "");
    expect(await loadCareer(folder)).toEqual({ kind: "damaged" });
  });

  it("refuses a save written by a newer version", async () => {
    await saveCareer(folder, career());
    await writeFile(
      file("career.json"),
      JSON.stringify({ ...career(), schemaVersion: 3 }),
    );
    expect(await loadCareer(folder)).toEqual({
      kind: "too-new",
      schemaVersion: 3,
    });
  });

  it.each([
    ["save", "career.json", false],
    ["backup", "career.bak.json", true],
  ])(
    "opens a %s of version 1 and keeps a copy of it",
    async (_, name, fromBackup) => {
      await writeFile(file(name), oldSave());
      const loaded = await loadCareer(folder);
      expect(loaded).toEqual({
        kind: "career",
        career: career("Old"),
        fromBackup,
      });
      if (loaded.kind !== "career") return;
      expect(loaded.career).toMatchObject({ schemaVersion: 2, balance: 5000 });
      expect(await readFile(file("career.v1.json"), "utf8")).toBe(oldSave());
    },
  );

  it("opens a save of version 1 even when it cannot be copied", async () => {
    await writeFile(file("career.json"), oldSave());
    // A folder with the name of the copy makes the copy fail
    await mkdir(file("career.v1.json"));
    expect(await loadCareer(folder)).toMatchObject({ kind: "career" });
  });

  it("archives the save and its backup under the career's start", async () => {
    await saveCareer(folder, career());
    await saveCareer(folder, career());
    await archiveCareer(folder, new Date("2027-01-01T00:00:00Z"));
    expect(await loadCareer(folder)).toEqual({ kind: "none" });
    expect((await readdir(file("archive"))).sort()).toEqual([
      "2026-12-26T06-00-00-000Z.bak.json",
      "2026-12-26T06-00-00-000Z.json",
    ]);
  });

  it("archives a damaged save under the current time", async () => {
    await writeFile(file("career.json"), "{");
    await archiveCareer(folder, new Date("2027-01-01T00:00:00Z"));
    expect(await readdir(file("archive"))).toEqual([
      "2027-01-01T00-00-00-000Z.json",
    ]);
  });
});
