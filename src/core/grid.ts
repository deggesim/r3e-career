import { MAX_GRID, type CarSeat } from "./catalog";
import { shuffle, type Rng } from "./random";

/** Livery ids: `kept` first, then others at random, no driver twice, at most 24. */
export const drawGrid = (
  seats: CarSeat[],
  kept: number[],
  rng: Rng,
): number[] => {
  const first = kept.flatMap(
    (id) => seats.find((seat) => seat.liveryId === id) ?? [],
  );
  const others = seats.filter((seat) => !kept.includes(seat.liveryId));
  const drivers = new Set<string>();
  const grid: number[] = [];
  for (const { liveryId, driverName } of [...first, ...shuffle(others, rng)]) {
    if (grid.length === MAX_GRID) break;
    if (drivers.has(driverName)) continue;
    // an empty name identifies nobody, so it is never taken
    if (driverName) drivers.add(driverName);
    grid.push(liveryId);
  }
  return grid;
};

/** How many cars that grid will have. The target is written before the grid is drawn. */
export const gridSizeOf = (seats: CarSeat[]): number => {
  const names = seats.map((seat) => seat.driverName);
  const unnamed = names.filter((name) => !name).length;
  const named = new Set(names.filter(Boolean)).size;
  return Math.min(MAX_GRID, named + unnamed);
};
