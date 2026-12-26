import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type Settings = {
  /** Only when the player had to choose it. */
  gameFolder?: string;
};

/** Damaged or missing settings are not worth an error: the app can ask again. */
export const loadSettings = async (file: string): Promise<Settings> => {
  try {
    const value: unknown = JSON.parse(await readFile(file, "utf8"));
    const gameFolder = (value as Settings | null)?.gameFolder;
    return typeof gameFolder === "string" ? { gameFolder } : {};
  } catch {
    return {};
  }
};

/** Writes to a temporary file first, so a crash cannot leave half a file. */
export const saveSettings = async (
  file: string,
  settings: Settings,
): Promise<void> => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(settings, null, 2));
  await rename(`${file}.tmp`, file);
};
