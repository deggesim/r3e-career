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
import type { Career, Championship, Offer, Year } from "../core/careerYear";
import { SERIES } from "../core/series";

const MAIN = "career.json";
const BACKUP = "career.bak.json";
const TEMPORARY = "career.tmp.json";
const SCHEMA_VERSION = 3;
const EXPORT_FORMAT = "r3e-career-export";
const EXPORT_VERSION = 1;

export type LoadedCareer =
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

/** The career in the content of a file, or why it cannot be used. */
const careerIn = (value: unknown): LoadedCareer | "unreadable" => {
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

const read = async (
  file: string,
): Promise<LoadedCareer | "missing" | "unreadable"> => {
  try {
    return careerIn(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    return isMissing(error) ? "missing" : "unreadable";
  }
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

/** Makes a folder named after the career's start, or that name with a number when it is taken. */
const makeFolder = async (
  careersFolder: string,
  createdAt: string,
): Promise<string> => {
  await mkdir(careersFolder, { recursive: true });
  // Read as a date: an imported text must not lead to another folder. Windows refuses ":" in names
  const start = new Date(createdAt).toISOString().replace(/[:.]/g, "-");
  for (let copy = 1; ; copy++) {
    const id = copy === 1 ? start : `${start}-${copy}`;
    try {
      await mkdir(path.join(careersFolder, id));
      return id;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
};

/** Saves a career in a new folder of `careersFolder`, and answers its id: the name of the folder. */
export const createCareer = async (
  careersFolder: string,
  career: Career,
): Promise<string> => {
  const id = await makeFolder(careersFolder, career.createdAt);
  const folder = path.join(careersFolder, id);
  try {
    await saveCareer(folder, career);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
  return id;
};

/** All the careers, the one started first at the top, also those that cannot be opened. */
export const listCareers = async (
  careersFolder: string,
): Promise<{ id: string; saved: LoadedCareer }[]> => {
  const names = await readdir(careersFolder).catch((error: unknown) => {
    if (isMissing(error)) return [];
    throw error;
  });
  const careers = await Promise.all(
    names.sort().map(async (id) => ({
      id,
      saved: await loadCareer(path.join(careersFolder, id)),
    })),
  );
  return careers.filter(({ saved }) => saved.kind !== "none");
};

/** Moves the save of a version with a single career, and its backup, to a folder of its own. */
export const adoptOldSave = async (
  userDataFolder: string,
  careersFolder: string,
  now: Date,
): Promise<string | undefined> => {
  const old = await loadCareer(userDataFolder);
  if (old.kind === "none") return undefined;
  const id = await makeFolder(
    careersFolder,
    old.kind === "career" ? old.career.createdAt : now.toISOString(),
  );
  for (const file of [BACKUP, MAIN])
    await rename(
      path.join(userDataFolder, file),
      path.join(careersFolder, id, file),
    ).catch((error: unknown) => {
      if (!isMissing(error)) throw error;
    });
  await rm(path.join(userDataFolder, TEMPORARY), { force: true });
  return id;
};

/** Writes to a temporary file first: an older export is replaced only by a whole one. */
export const writeExport = async (
  file: string,
  careers: Career[],
): Promise<void> => {
  const temporary = `${file}.tmp`;
  try {
    await writeFile(
      temporary,
      JSON.stringify({
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        careers,
      }),
    );
    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
};

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isListOf = <T>(
  list: T[],
  isValid: (each: T) => boolean = () => true,
): boolean =>
  Array.isArray(list) && list.every((each) => isObject(each) && isValid(each));

const isYear = ({ number, phase, offers, championships }: Year): boolean =>
  Number.isFinite(number) &&
  ["offers", "racing", "finished"].includes(phase) &&
  [offers, championships].every((list: (Offer | Championship)[]) =>
    isListOf(
      list,
      ({ seriesId, contract, grid, rounds }) =>
        typeof seriesId === "string" &&
        isObject(contract) &&
        Array.isArray(grid) &&
        isListOf<object>(rounds),
    ),
  );

/** More than for a save of this folder: the file comes from outside, and must not leave a career that cannot be shown. */
const canBeImported = (career: Career): boolean =>
  !Number.isNaN(Date.parse(career.createdAt)) &&
  [career.createdAt, career.seed, career.driverName, career.name ?? ""].every(
    (text) => typeof text === "string",
  ) &&
  [
    career.reputation,
    career.balance,
    ...(career.loan
      ? [
          career.loan.amount,
          career.loan.rate,
          career.loan.races,
          career.loan.paid,
        ]
      : []),
  ].every(Number.isFinite) &&
  [career.ownedCarIds, career.ownedTrackIds].every(Array.isArray) &&
  isObject(career.prestige) &&
  isYear(career.year) &&
  isListOf(career.history, isYear) &&
  isListOf(career.messages, ({ id }) => typeof id === "string");

/** A newer app can add a series without a new version of the save. */
const hasUnknownSeries = ({ year, history }: Career): boolean =>
  [year, ...history]
    .flatMap(({ offers, championships }) => [...offers, ...championships])
    .some(({ seriesId }) => !SERIES.some(({ id }) => id === seriesId));

/** The careers of an export. One that cannot be opened refuses the whole file. */
export const parseExport = (
  text: string,
): { careers: Career[] } | { failure: "not-export" | "too-new" } => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { failure: "not-export" };
  }
  const { format, version, careers } = (value ?? {}) as Record<string, unknown>;
  if (format !== EXPORT_FORMAT || typeof version !== "number")
    return { failure: "not-export" };
  if (version > EXPORT_VERSION) return { failure: "too-new" };
  if (!Array.isArray(careers) || careers.length === 0)
    return { failure: "not-export" };

  const read = careers.map(careerIn);
  if (read.some((each) => typeof each === "object" && each.kind === "too-new"))
    return { failure: "too-new" };
  const valid = read.flatMap((each) =>
    typeof each === "object" &&
    each.kind === "career" &&
    canBeImported(each.career)
      ? [each.career]
      : [],
  );
  if (valid.length < careers.length) return { failure: "not-export" };
  return valid.some(hasUnknownSeries)
    ? { failure: "too-new" }
    : { careers: valid };
};
