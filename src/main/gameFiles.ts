import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const GAME_FOLDER = path.join(
  "steamapps",
  "common",
  "RaceRoom Racing Experience",
);
const DATA_FILE = path.join("Game", "GameData", "General", "r3e-data.json");

const readText = async (file: string): Promise<string | null> => {
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
};

const unique = (folders: string[]): string[] => [
  ...new Set(folders.map((folder) => path.normalize(folder))),
];

/** Where Steam itself may be installed: the registry knows, the usual folders are a fallback. */
export const findSteamFolders = async (): Promise<string[]> => {
  if (process.platform !== "win32") return [];
  const fromRegistry = await promisify(execFile)("reg", [
    "query",
    String.raw`HKCU\Software\Valve\Steam`,
    "/v",
    "SteamPath",
  ])
    .then(({ stdout }) => /SteamPath\s+REG_SZ\s+(.+)/.exec(stdout)?.[1]?.trim())
    .catch(() => undefined);
  const programFolders = [
    process.env["ProgramFiles(x86)"],
    process.env.ProgramFiles,
  ].filter((folder) => folder !== undefined);
  return unique([
    ...(fromRegistry ? [fromRegistry] : []),
    ...programFolders.map((folder) => path.join(folder, "Steam")),
  ]);
};

/** Steam lists its libraries, on every drive, in this file. */
const readLibraries = async (steamFolder: string): Promise<string[]> => {
  const text = await readText(
    path.join(steamFolder, "steamapps", "libraryfolders.vdf"),
  );
  const listed = [...(text ?? "").matchAll(/"path"\s+"([^"]+)"/g)].map(
    (match) => match[1]!.replaceAll("\\\\", "\\"),
  );
  return [steamFolder, ...listed];
};

export type GameSearch = {
  game?: { folder: string; dataText: string };
  searched: string[];
};

/** Returns the text of r3e-data.json if `folder` is a RaceRoom installation. */
export const readGameData = (folder: string): Promise<string | null> =>
  readText(path.join(folder, DATA_FILE));

/** Looks for RaceRoom in the folder chosen by the player, then in every Steam library. */
export const findGame = async (
  steamFolders: string[],
  chosenFolder?: string,
): Promise<GameSearch> => {
  const libraries = (await Promise.all(steamFolders.map(readLibraries))).flat();
  const searched = unique([
    ...(chosenFolder ? [chosenFolder] : []),
    ...libraries.map((library) => path.join(library, GAME_FOLDER)),
  ]);
  for (const folder of searched) {
    const dataText = await readGameData(folder);
    if (dataText !== null) return { game: { folder, dataText }, searched };
  }
  return { searched };
};
