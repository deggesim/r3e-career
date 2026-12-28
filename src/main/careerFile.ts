import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type { Career } from "../core/careerYear";

const MAIN = "career.json";
const BACKUP = "career.bak.json";
const TEMPORARY = "career.tmp.json";
const SCHEMA_VERSION = 3;

type LoadedCareer =
  | { kind: "none" }
  | { kind: "career"; career: Career; fromBackup: boolean }
  /** Written by a newer version of the app: never write over it. */
  | { kind: "too-new"; schemaVersion: number }
  /** Version 1 or 2, a single championship at a time: it cannot be turned into this version. */
  | { kind: "too-old"; schemaVersion: number }
  /** Neither the save nor its backup can be read. */
  | { kind: "damaged" };

const isMissing = (error: unknown): boolean =>
  (error as NodeJS.ErrnoException).code === "ENOENT";

/** The career in a file, or why it cannot be used. */
const read = async (
  file: string,
): Promise<LoadedCareer | "missing" | "unreadable"> => {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    return isMissing(error) ? "missing" : "unreadable";
  }
  const { schemaVersion, year } = (value ?? {}) as {
    schemaVersion?: unknown;
    year?: unknown;
  };
  if (typeof schemaVersion === "number" && schemaVersion > SCHEMA_VERSION)
    return { kind: "too-new", schemaVersion };
  if (schemaVersion === 1 || schemaVersion === 2)
    return { kind: "too-old", schemaVersion };
  // shortcut: checks only the version and the year, the rest is trusted as this app wrote it
  if (
    schemaVersion !== SCHEMA_VERSION ||
    typeof year !== "object" ||
    year === null
  )
    return "unreadable";
  return { kind: "career", career: value as Career, fromBackup: false };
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
  career: Career,
): Promise<void> => {
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, TEMPORARY), JSON.stringify(career));
  // A damaged or missing save must not replace a good backup
  if (typeof (await read(path.join(folder, MAIN))) === "object")
    await copyFile(path.join(folder, MAIN), path.join(folder, BACKUP));
  await rename(path.join(folder, TEMPORARY), path.join(folder, MAIN));
};

/**
 * Moves the save and its backup to `archive`, named after the career's start. Nothing is deleted or
 * replaced: a career started when an unreadable save was archived has the same name.
 */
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
  const start = createdAt.replace(/[:.]/g, "-");
  const archive = path.join(folder, "archive");
  await mkdir(archive, { recursive: true });
  const taken = await readdir(archive);
  let name = start;
  for (
    let copy = 2;
    taken.includes(`${name}.json`) || taken.includes(`${name}.bak.json`);
    copy++
  )
    name = `${start}-${copy}`;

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
