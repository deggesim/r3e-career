import {
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type { CareerFile } from "../core/career";
import { START_BALANCE } from "../core/rules";

const MAIN = "career.json";
const BACKUP = "career.bak.json";
const TEMPORARY = "career.tmp.json";
const VERSION_1_COPY = "career.v1.json";
const SCHEMA_VERSION = 2;

/** Version 1 had no money. */
type CareerFile1 = Omit<CareerFile, "schemaVersion" | "balance"> & {
  schemaVersion: 1;
};

const fromVersion1 = (career: CareerFile1): CareerFile => ({
  ...career,
  schemaVersion: 2,
  balance: START_BALANCE,
});

export type LoadedCareer =
  | { kind: "none" }
  | { kind: "career"; career: CareerFile; fromBackup: boolean }
  /** Written by a newer version of the app: never write over it. */
  | { kind: "too-new"; schemaVersion: number }
  /** Neither the save nor its backup can be read. */
  | { kind: "damaged" };

const isMissing = (error: unknown): boolean =>
  (error as NodeJS.ErrnoException).code === "ENOENT";

/** The career in a file, brought to today's version, or why it cannot be used. */
const read = async (
  file: string,
): Promise<LoadedCareer | "missing" | "unreadable"> => {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    return isMissing(error) ? "missing" : "unreadable";
  }
  const { schemaVersion, season } = (value ?? {}) as Partial<
    CareerFile | CareerFile1
  >;
  if (typeof schemaVersion === "number" && schemaVersion > SCHEMA_VERSION)
    return { kind: "too-new", schemaVersion };
  // shortcut: checks only the version and the season, the rest is trusted as this app wrote it
  if (typeof season !== "object" || season === null) return "unreadable";
  if (schemaVersion === 1) {
    // Not worth stopping for: the first save keeps the old file as the backup too
    await copyFile(file, path.join(path.dirname(file), VERSION_1_COPY)).catch(
      (error: Error) => console.warn("Copy of the old save:", error.message),
    );
    return {
      kind: "career",
      career: fromVersion1(value as CareerFile1),
      fromBackup: false,
    };
  }
  if (schemaVersion !== SCHEMA_VERSION) return "unreadable";
  return { kind: "career", career: value as CareerFile, fromBackup: false };
};

/** The save in `folder`, or its backup when the save cannot be read. */
export const loadCareer = async (folder: string): Promise<LoadedCareer> => {
  const main = await read(path.join(folder, MAIN));
  if (typeof main === "object") return main;

  const backup = await read(path.join(folder, BACKUP));
  if (typeof backup === "object")
    return backup.kind === "career" ? { ...backup, fromBackup: true } : backup;
  return main === "missing" && backup === "missing"
    ? { kind: "none" }
    : { kind: "damaged" };
};

/**
 * Writes a temporary file, copies the current save to the backup, then replaces the save.
 * The save is a whole file at every moment, even if the app stops halfway.
 */
export const saveCareer = async (
  folder: string,
  career: CareerFile,
): Promise<void> => {
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, TEMPORARY), JSON.stringify(career));
  // A damaged or missing save must not replace a good backup
  if (typeof (await read(path.join(folder, MAIN))) === "object")
    await copyFile(path.join(folder, MAIN), path.join(folder, BACKUP));
  await rename(path.join(folder, TEMPORARY), path.join(folder, MAIN));
};

/** Moves the save and its backup to `archive`, named after the career's start. Nothing is deleted. */
export const archiveCareer = async (
  folder: string,
  now: Date,
): Promise<void> => {
  const main = await read(path.join(folder, MAIN));
  const createdAt =
    typeof main === "object" && main.kind === "career"
      ? main.career.createdAt
      : now.toISOString();
  // Windows refuses ":" in file names
  const name = createdAt.replace(/[:.]/g, "-");
  const archive = path.join(folder, "archive");
  await mkdir(archive, { recursive: true });

  for (const [file, archived] of [
    [MAIN, `${name}.json`],
    [BACKUP, `${name}.bak.json`],
  ] as const) {
    await rename(path.join(folder, file), path.join(archive, archived)).catch(
      (error: unknown) => {
        if (!isMissing(error)) throw error;
      },
    );
  }
  await rm(path.join(folder, TEMPORARY), { force: true });
};
