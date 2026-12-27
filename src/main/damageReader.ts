import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import {
  countReading,
  NO_READINGS,
  type Damage,
  type DamageCount,
  type Reading,
} from "../core/damage";

export type DamageReader = {
  start: () => void;
  stop: () => void;
  /** Undefined when nothing was read since `start`. It stays after `stop`. */
  damage: () => Damage | undefined;
};

type DamageReaderOptions = {
  layoutId: number;
  onError: (error: Error) => void;
  /** Tests only. */
  mapName?: string;
  /** Tests only. */
  command?: string;
};

// From r3e.h in github.com/sector3studios/r3e-api, version 3.6. The game writes the second number
// itself: another one means that the fields have moved.
const VERSION_MAJOR = 3;
const ALL_DRIVERS_OFFSET = 2008;

/**
 * Writes one line every half second: version_major, all_drivers_offset, game_mode, game_in_replay,
 * layout_id, session_type, session_phase, finish_status, then the four parts of car_damage. The
 * line is empty while the game is closed.
 *
 * The memory is opened again each time: an open handle would keep it alive after the game.
 */
const scriptFor = (mapName: string): string => `
$ErrorActionPreference = 'Stop'
$culture = [Globalization.CultureInfo]::InvariantCulture
while ($true) {
  $line = ''
  try {
    $map = [IO.MemoryMappedFiles.MemoryMappedFile]::OpenExisting('${mapName}', 'Read')
    try {
      $view = $map.CreateViewAccessor(0, 2000, 'Read')
      $values = @(0, 8, 16, 28, 732, 780, 796, 996 | ForEach-Object { $view.ReadInt32($_) }) +
        @(1984, 1988, 1992, 1996 | ForEach-Object { $view.ReadSingle($_).ToString('R', $culture) })
      $view.Dispose()
      $line = $values -join ' '
    } finally { $map.Dispose() }
  } catch {}
  [Console]::Out.WriteLine($line)
  Start-Sleep -Milliseconds 500
}`;

/** Undefined when the game is closed, or when a patch has moved the fields. */
export const parseReading = (
  line: string,
  atMs: number,
): Reading | undefined => {
  const values = line.split(" ").map(Number);
  if (
    values.length !== 12 ||
    !values.every(Number.isFinite) ||
    values[0] !== VERSION_MAJOR ||
    values[1] !== ALL_DRIVERS_OFFSET
  )
    return undefined;
  const at = (index: number) => values[index]!;
  return {
    atMs,
    gameMode: at(2),
    inReplay: at(3),
    layoutId: at(4),
    sessionType: at(5),
    sessionPhase: at(6),
    finishStatus: at(7),
    parts: {
      engine: at(8),
      transmission: at(9),
      aerodynamics: at(10),
      suspension: at(11),
    },
  };
};

/**
 * Reads the damage of the player's car from RaceRoom's shared memory during a race.
 *
 * Windows PowerShell does it, so the app needs no native library. It is not detached: Windows ends
 * it with the app. When it cannot run, the damage is simply not read.
 */
export const createDamageReader = ({
  layoutId,
  onError,
  mapName = "$R3E",
  command = "powershell.exe",
}: DamageReaderOptions): DamageReader => {
  let count: DamageCount = NO_READINGS;
  let child: ChildProcess | undefined;

  const run = () => {
    const process = spawn(
      command,
      ["-NoProfile", "-NonInteractive", "-Command", scriptFor(mapName)],
      { stdio: ["ignore", "pipe", "ignore"], windowsHide: true },
    );
    child = process;
    process.once("error", onError);
    process.once("exit", (code) => {
      // `stop` forgets the process before it ends it
      if (child === process)
        onError(new Error(`PowerShell ended with code ${code}.`));
    });
    createInterface({ input: process.stdout }).on("line", (line) => {
      const reading = parseReading(line, Date.now());
      if (reading) count = countReading(count, reading, layoutId);
    });
  };

  const start = () => {
    try {
      run();
    } catch (error) {
      // Windows refuses to run it: only some failures come as an event
      onError(error as Error);
    }
  };

  const stop = () => {
    const process = child;
    child = undefined;
    process?.kill();
  };

  return { start, stop, damage: () => count.damage };
};
