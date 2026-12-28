import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startCareer } from "../core/careerEngine";
import type { Career } from "../core/careerYear";
import { careerCatalog } from "../core/fixtures";
import { archiveCareer, loadCareer, saveCareer } from "./careerFile";

let folder: string;

const career = (driverName = "Ada Berg"): Career =>
  startCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed: "seed",
      driverName,
      ownedCarIds: [1000],
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );

const file = (name: string) => path.join(folder, name);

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

  it.each(["{", "null", '{"schemaVersion":3}', "{}"])(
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
      JSON.stringify({ ...career(), schemaVersion: 4 }),
    );
    expect(await loadCareer(folder)).toEqual({
      kind: "too-new",
      schemaVersion: 4,
    });
  });

  it.each([1, 2])(
    "does not open a save of version %i, and archives it when a new career starts",
    async (schemaVersion) => {
      // Only this app reads these files: the spaces show that nobody wrote them again
      const text = `{ "schemaVersion": ${schemaVersion}, "season": {} }`;
      await writeFile(file("career.json"), text);
      await writeFile(file("career.bak.json"), `${text} `);
      expect(await loadCareer(folder)).toEqual({
        kind: "too-old",
        schemaVersion,
      });
      expect((await readdir(folder)).sort()).toEqual([
        "career.bak.json",
        "career.json",
      ]);

      await archiveCareer(folder, new Date("2027-01-01T00:00:00Z"));
      await saveCareer(folder, career());
      expect(await readdir(folder)).not.toContain("career.bak.json");
      const archived = file("archive/2027-01-01T00-00-00-000Z");
      expect(await readFile(`${archived}.json`, "utf8")).toBe(text);
      expect(await readFile(`${archived}.bak.json`, "utf8")).toBe(`${text} `);
    },
  );

  it("tells that only an old backup is left", async () => {
    await writeFile(file("career.json"), "{");
    await writeFile(file("career.bak.json"), '{"schemaVersion":2}');
    expect(await loadCareer(folder)).toMatchObject({ kind: "too-old" });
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
