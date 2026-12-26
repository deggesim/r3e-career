import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const POLL_INTERVAL_MS = 2000;

/** A race file, read whole once the game finished writing it. */
export type ResultFile = {
  fileName: string;
  modifiedAtMs: number;
  content: string;
};

/** Race files only: "Race1.txt" or "2026_12_25_22_30_00_Race1.txt". */
const RACE_FILE = /(^|_)Race\d*\.(txt|json)$/i;

type ResultWatcherOptions = {
  directory: string;
  sinceMs: number;
  onFile: (file: ResultFile) => void;
  onError: (error: Error) => void;
};

export type ResultWatcher = {
  start: (intervalMs?: number) => void;
  stop: () => void;
  poll: () => Promise<void>;
};

/**
 * Reports races that appear in RaceRoom's results folder.
 *
 * It polls instead of using fs.watch because the game writes a file in several
 * steps: a file is ready when it did not change between two polls. RaceRoom creates a
 * race file when the race starts and writes it again at the end, so a file that changes
 * after it was reported is reported again.
 */
export const createResultWatcher = ({
  directory,
  sinceMs,
  onFile,
  onError,
}: ResultWatcherOptions): ResultWatcher => {
  // Races started before this launch: names carry a timestamp, so they are never reused
  const tooOld = new Set<string>();
  // Size and time of each file, at the last poll and when it was last reported
  const seen = new Map<string, string>();
  const reported = new Map<string, string>();
  let timer: NodeJS.Timeout | undefined;
  let polling = false;
  let stopped = false;
  // Folder or file name → last problem, so that a retry every 2 s logs it once
  const reportedErrors = new Map<string, string>();

  const attempt = async (name: string, action: () => Promise<void>) => {
    try {
      await action();
      reportedErrors.delete(name);
    } catch (error) {
      const { message } = error as Error;
      if (reportedErrors.get(name) !== message) onError(error as Error);
      reportedErrors.set(name, message);
    }
  };

  const checkFile = async (fileName: string): Promise<void> => {
    const filePath = path.join(directory, fileName);
    const { size, mtimeMs } = await stat(filePath);
    if (mtimeMs < sinceMs) {
      tooOld.add(fileName);
      return;
    }

    const version = `${size}:${mtimeMs}`;
    const isStable = size > 0 && seen.get(fileName) === version;
    seen.set(fileName, version);
    if (!isStable || reported.get(fileName) === version) return;

    const content = await readFile(filePath, "utf8");
    if (stopped) return;
    reported.set(fileName, version);
    onFile({ fileName, modifiedAtMs: mtimeMs, content });
  };

  const poll = async (): Promise<void> => {
    // A slow disk must not pile up overlapping polls
    if (polling || stopped) return;
    polling = true;
    await attempt(directory, async () => {
      const fileNames = await readdir(directory);
      for (const fileName of fileNames.sort()) {
        if (!RACE_FILE.test(fileName) || tooOld.has(fileName)) continue;
        // A locked file is tried again at the next poll and must not block the others
        await attempt(fileName, () => checkFile(fileName));
      }
    });
    polling = false;
  };

  return {
    poll,
    start: (intervalMs = POLL_INTERVAL_MS) => {
      void poll();
      timer = setInterval(() => void poll(), intervalMs);
    },
    stop: () => {
      stopped = true;
      clearInterval(timer);
    },
  };
};
