/** One car in a finished race. Times in milliseconds, undefined when the game has none. */
export type RaceEntry = {
  liveryId: number;
  carId: number;
  driverName: string;
  /** Only the player has one: the AI drivers have -1 in the file. */
  userId?: number;
  laps: number;
  /** Missing for the cars that were lapped, retired or still running. */
  raceTimeMs?: number;
  bestLapMs?: number;
};

/** What the career needs from a RaceRoom result file, best car first. */
export type RaceReport = {
  layoutId: number;
  /**
   * No car has a race time: the player left before the winner finished. Seen in races in
   * laps only: in a timed race the game invents the times too.
   */
  abandoned: boolean;
  entries: RaceEntry[];
};

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** RaceRoom writes -1 (or 0) for "not available". */
const positive = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;

const parseCar = (driver: Json): { place: number; entry: RaceEntry } | null => {
  const liveryId = positive(driver.liveryId);
  const carId = positive(driver.carId);
  if (!liveryId || !carId) return null;
  return {
    place: positive(driver.place) ?? Infinity,
    entry: {
      liveryId,
      carId,
      driverName: typeof driver.name === "string" ? driver.name : "",
      userId: positive(Number(driver.userId)),
      laps: positive(driver.totalLaps) ?? 0,
      raceTimeMs: positive(driver.raceTimeMs),
      bestLapMs: positive(driver.bestLapTimeMs),
    },
  };
};

/**
 * Parses a result file. Returns null for anything that is not a complete race result.
 *
 * The order is the game's own `place`. It cannot be worked out again from the times:
 * a lapped car has no race time, and an invalid lap has no lap time.
 */
export const parseRaceReport = (text: string): RaceReport | null => {
  let json: unknown;
  try {
    // trim() also removes a byte order mark, which JSON.parse rejects
    json = JSON.parse(text.trim());
  } catch {
    return null;
  }
  if (!isObject(json) || !isObject(json.event) || !Array.isArray(json.drivers))
    return null;
  const layoutId = positive(json.event.layoutId);
  if (!layoutId) return null;

  const cars = json.drivers
    .filter(isObject)
    .map(parseCar)
    .filter((car) => car !== null);
  // Infinity - Infinity is NaN: cars without a place keep the order of the file
  const entries = cars
    .sort((a, b) => a.place - b.place || 0)
    .map(({ entry }) => entry);
  return {
    layoutId,
    abandoned: entries.every((entry) => entry.raceTimeMs === undefined),
    entries,
  };
};
