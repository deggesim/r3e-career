import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isLanguage, type Language } from "../shared/i18n";

type Settings = {
  /** Only when the player had to choose it. */
  gameFolder?: string;
  /** Only when the player chose it: until then the app follows the system. */
  language?: Language;
  /** The open career: the name of its folder. */
  careerId?: string;
};

/** Damaged or missing settings are not worth an error: the app can ask again. */
export const loadSettings = async (file: string): Promise<Settings> => {
  try {
    const value: unknown = JSON.parse(await readFile(file, "utf8"));
    const { gameFolder, language, careerId } = (value ?? {}) as Record<
      string,
      unknown
    >;
    return {
      ...(typeof gameFolder === "string" && { gameFolder }),
      ...(isLanguage(language) && { language }),
      ...(typeof careerId === "string" && { careerId }),
    };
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

/** Keeps the settings that `change` does not name. */
export const updateSettings = async (
  file: string,
  change: Settings,
): Promise<void> =>
  saveSettings(file, { ...(await loadSettings(file)), ...change });
