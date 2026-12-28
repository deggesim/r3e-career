import { describe, expect, it } from "vitest";
import type { CarSeat } from "./catalog";
import { drawGrid, gridSizeOf } from "./grid";
import { createRng } from "./random";

/** Liveries 1 to `count`; the driver of each is given by `driverOf`. */
const seatsWith = (
  count: number,
  driverOf: (liveryId: number) => string = (id) => `Driver ${id}`,
): CarSeat[] =>
  Array.from({ length: count }, (_, i) => ({
    liveryId: i + 1,
    carId: 1,
    carName: "Car",
    number: String(i + 1),
    teamName: `Team ${i + 1}`,
    driverName: driverOf(i + 1),
  }));

const driversOf = (seats: CarSeat[], grid: number[]) =>
  grid.map((id) => seats.find((seat) => seat.liveryId === id)!.driverName);

describe("drawGrid", () => {
  it("puts 24 different cars and drivers on the grid, the kept ones included", () => {
    // liveries 51 to 60 share the drivers of 1 to 10
    const seats = seatsWith(60, (id) => `Driver ${id > 50 ? id - 50 : id}`);
    const grid = drawGrid(seats, [55, 20, 40], createRng("grid"));
    expect(grid.slice(0, 3)).toEqual([55, 20, 40]);
    expect(grid).toHaveLength(24);
    expect(new Set(grid).size).toBe(24);
    expect(new Set(driversOf(seats, grid)).size).toBe(24);
    expect(gridSizeOf(seats)).toBe(24);
  });

  it("draws the others at random", () => {
    const seats = seatsWith(60);
    expect(drawGrid(seats, [], createRng("a"))).not.toEqual(
      drawGrid(seats, [], createRng("b")),
    );
  });

  it("takes every driver of a small series", () => {
    const small = seatsWith(18);
    expect(drawGrid(small, [], createRng("grid"))).toHaveLength(18);
    expect(gridSizeOf(small)).toBe(18);

    const shared = seatsWith(25, (id) => `Driver ${id % 20}`);
    expect(drawGrid(shared, [], createRng("grid"))).toHaveLength(20);
    expect(gridSizeOf(shared)).toBe(20);
  });

  it("keeps the kept livery when another one shares its driver", () => {
    const seats = seatsWith(18, (id) => (id > 16 ? "Twin" : `Driver ${id}`));
    for (let i = 0; i < 20; i++) {
      const grid = drawGrid(seats, [18], createRng(`grid:${i}`));
      expect(grid).toContain(18);
      expect(grid).not.toContain(17);
    }
  });

  it("leaves out a kept livery that the series no longer has", () => {
    const grid = drawGrid(seatsWith(18), [99, 3], createRng("grid"));
    expect(grid[0]).toBe(3);
    expect(grid).not.toContain(99);
    expect(grid).toHaveLength(18);
  });

  it("does not count an empty driver name as one driver", () => {
    const seats = seatsWith(18, () => "");
    expect(drawGrid(seats, [], createRng("grid"))).toHaveLength(18);
    expect(gridSizeOf(seats)).toBe(18);
  });
});
