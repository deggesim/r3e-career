import type { GameCatalog, Seat } from "../core/gameData";
import type { TFunction } from "i18next";

/** Undefined when a game update removed the car during the season. */
export const seatOf = (
  { seats }: GameCatalog,
  liveryId: number,
): Seat | undefined => seats.find((seat) => seat.liveryId === liveryId);

/** The layout may be gone too: an update that adds cars can make it too small. */
export const layoutOf = (
  { tracks }: GameCatalog,
  layoutId: number,
  t: TFunction,
): { track: string; layout?: string } => {
  for (const { name, layouts } of tracks) {
    const layout = layouts.find(({ id }) => id === layoutId);
    if (layout) return { track: name, layout: layout.name };
  }
  return { track: t("unknownLayout", { layoutId }) };
};
