import type { TFunction } from "i18next";
import { missingLayouts } from "../core/calendar";
import type { CareerCatalog, CarSeat } from "../core/catalog";
import { hasFirstCar, type Owned } from "../core/ownership";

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

/** The layout may be gone too. */
export const layoutOf = (
  { tracks }: CareerCatalog,
  layoutId: number,
  t: TFunction,
): { track: string; layout?: string } => {
  for (const { name, layouts } of tracks) {
    const layout = layouts.find(({ id }) => id === layoutId);
    if (layout) return { track: name, layout: layout.name };
  }
  return { track: t("unknownLayout", { layoutId }) };
};

/** What the player must still tick before a career can go on. */
export const missingTexts = (
  { ownedCarIds, ownedTrackIds }: Owned,
  catalog: CareerCatalog,
  t: TFunction,
): string[] => {
  const count = missingLayouts(catalog.tracks, ownedTrackIds);
  return [
    ...(hasFirstCar(ownedCarIds, catalog) ? [] : [t("noFirstCar")]),
    ...(count > 0 ? [t("moreLayouts", { count })] : []),
  ];
};
