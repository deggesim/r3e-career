import type { CareerCatalog, CarSeat } from "../core/catalog";

/** Undefined when a game update removed the car during the year. */
export const seatOf = (
  { series }: CareerCatalog,
  liveryId: number,
): CarSeat | undefined => {
  for (const { seats } of series) {
    const seat = seats.find((each) => each.liveryId === liveryId);
    if (seat) return seat;
  }
  return undefined;
};
