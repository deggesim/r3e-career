import { createRng, shuffle } from "./random";

export const TURNS = 4;
/** One round of each turn falls in each block of 4 Sundays. */
const BLOCKS = 8;

/** Of every career, whenever it is created. */
export const FIRST_YEAR = 2026;

/** The 8 dates of each turn: datesByTurn(…)[turn][round]. */
export const datesByTurn = (year: number, seed: string): string[][] => {
  const firstSunday =
    1 + ((7 - new Date(Date.UTC(year, 2, 1)).getUTCDay()) % 7);
  const turns = Array.from({ length: TURNS }, (_, turn) => turn);
  const dates = turns.map((): string[] => []);
  for (let block = 0; block < BLOCKS; block++) {
    const order = shuffle(turns, createRng(`${seed}:turns:${year}:${block}`));
    order.forEach((turn, week) => {
      const day = firstSunday + 7 * (block * TURNS + week);
      const date = new Date(Date.UTC(year, 2, day));
      dates[turn]!.push(date.toISOString().slice(0, 10));
    });
  }
  return dates;
};
