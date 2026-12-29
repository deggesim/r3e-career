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
import { startCareer } from "../core/careerEngine";
import type { Career } from "../core/careerYear";
import { careerCatalog } from "../core/fixtures";
import {
  adoptOldSave,
  createCareer,
  listCareers,
  loadCareer,
  parseExport,
  saveCareer,
  writeExport,
} from "./careerFile";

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

  it.each([1, 2])("does not open a save of version %i", async (version) => {
    await writeFile(file("career.json"), `{"schemaVersion":${version}}`);
    expect(await loadCareer(folder)).toEqual({
      kind: "too-old",
      schemaVersion: version,
    });
  });

  it("tells that only an old backup is left", async () => {
    await writeFile(file("career.json"), "{");
    await writeFile(file("career.bak.json"), '{"schemaVersion":2}');
    expect(await loadCareer(folder)).toMatchObject({ kind: "too-old" });
  });
});

const START = "2026-12-26T06-00-00-000Z";
const LATER = new Date("2027-01-01T00:00:00Z");

describe("folder of careers", () => {
  it("is empty before the first career", async () => {
    expect(await listCareers(file("careers"))).toEqual([]);
  });

  it("gives each career its own folder, also when two started together", async () => {
    expect(await createCareer(file("careers"), career("First"))).toBe(START);
    expect(await createCareer(file("careers"), career("Second"))).toBe(
      `${START}-2`,
    );
    expect(await listCareers(file("careers"))).toEqual([
      {
        id: START,
        saved: { kind: "career", career: career("First"), fromBackup: false },
      },
      {
        id: `${START}-2`,
        saved: { kind: "career", career: career("Second"), fromBackup: false },
      },
    ]);
  });

  it("lists a damaged career next to the others, and no empty folder", async () => {
    await createCareer(file("careers"), career());
    await mkdir(file("careers/damaged"));
    await writeFile(file("careers/damaged/career.json"), "{");
    await mkdir(file("careers/empty"));
    expect(
      (await listCareers(file("careers"))).map(({ id, saved }) => [
        id,
        saved.kind,
      ]),
    ).toEqual([
      [START, "career"],
      ["damaged", "damaged"],
    ]);
  });

  it("leaves nothing behind when a career cannot be written", async () => {
    // JSON has no such number: the save fails after its folder is made
    const broken = { ...career(), balance: 1n } as unknown as Career;
    await expect(createCareer(file("careers"), broken)).rejects.toThrow();
    expect(await readdir(file("careers"))).toEqual([]);
  });
});

describe("save of the version with one career", () => {
  it("moves with its backup to its own folder", async () => {
    await saveCareer(folder, career("First"));
    await saveCareer(folder, career("Second"));
    expect(await adoptOldSave(folder, file("careers"), LATER)).toBe(START);
    expect(await readdir(folder)).toEqual(["careers"]);
    expect((await readdir(file(`careers/${START}`))).sort()).toEqual([
      "career.bak.json",
      "career.json",
    ]);
    expect(await loadCareer(file(`careers/${START}`))).toMatchObject({
      career: { driverName: "Second" },
    });
    expect(await adoptOldSave(folder, file("careers"), LATER)).toBeUndefined();
  });

  it("moves under the current time when it cannot be read", async () => {
    await writeFile(file("career.json"), "{");
    const id = "2027-01-01T00-00-00-000Z";
    expect(await adoptOldSave(folder, file("careers"), LATER)).toBe(id);
    expect(await readFile(file(`careers/${id}/career.json`), "utf8")).toBe("{");
  });
});

describe("export", () => {
  const exported = (...careers: unknown[]) =>
    JSON.stringify({ format: "r3e-career-export", version: 1, careers });

  it("reads back what it wrote, over an older export", async () => {
    const careers = [career("First"), { ...career("Second"), name: "GT" }];
    await writeFile(file("careers.json"), "old");
    await writeExport(file("careers.json"), careers);
    expect(parseExport(await readFile(file("careers.json"), "utf8"))).toEqual({
      careers,
    });
    expect(await readdir(folder)).toEqual(["careers.json"]);
  });

  it.each([
    ["half a file", "{"],
    ["null", "null"],
    ["another file", "{}"],
    ["a save", JSON.stringify(career())],
    ["no career", exported()],
    ["no list", '{"format":"r3e-career-export","version":1,"careers":5}'],
    ["a null career", exported(career(), null)],
    ["a career without a year", exported({ ...career(), year: undefined })],
    ["a career of version 2", exported({ schemaVersion: 2 })],
    ["a start that is a path", exported({ ...career(), createdAt: "../../x" })],
    ["a driver without a name", exported({ ...career(), driverName: 5 })],
    ["a name that is not a text", exported({ ...career(), name: {} })],
    ["no past years", exported({ ...career(), history: undefined })],
    ["a damaged past year", exported({ ...career(), history: [{}] })],
    ["a loan without an amount", exported({ ...career(), loan: {} })],
    ["a null message", exported({ ...career(), messages: [null] })],
    ["no prestige", exported({ ...career(), prestige: undefined })],
    [
      "a phase it does not know",
      exported({ ...career(), year: { ...career().year, phase: "x" } }),
    ],
    [
      "an offer without a contract",
      exported({
        ...career(),
        year: { ...career().year, offers: [{ seriesId: "clio-cup" }] },
      }),
    ],
  ])("refuses %s", (_case, text) => {
    expect(parseExport(text)).toEqual({ failure: "not-export" });
  });

  it.each([
    exported({ ...career(), schemaVersion: 4 }),
    // A series added without a new version of the save
    exported({
      ...career(),
      year: {
        ...career().year,
        offers: [{ ...career().year.offers[0], seriesId: "nope" }],
      },
    }),
    '{"format":"r3e-career-export","version":2}',
  ])("tells that a file comes from a newer version", (text) => {
    expect(parseExport(text)).toEqual({ failure: "too-new" });
  });
});
