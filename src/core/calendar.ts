import type { CatalogTrack } from "./catalog";
import { shuffle, type Rng } from "./random";
import { MIN_LAYOUTS, ROUNDS } from "./rules";

/** The tracks the player owns, among those the series can use. */
export const ownedTracks = (
  tracks: CatalogTrack[],
  ownedTrackIds: number[],
): CatalogTrack[] => tracks.filter((track) => ownedTrackIds.includes(track.id));

/** How many more layouts the player needs before a career can start. */
export const missingLayouts = (
  tracks: CatalogTrack[],
  ownedTrackIds: number[],
): number =>
  Math.max(
    0,
    MIN_LAYOUTS -
      ownedTracks(tracks, ownedTrackIds).flatMap((track) => track.layouts)
        .length,
  );

/**
 * Draws the layout of every round, one per track. With fewer tracks than rounds they come
 * back with another layout, never twice in a row unless there is only one track.
 */
export const drawCalendar = (
  tracks: CatalogTrack[],
  ownedTrackIds: number[],
  rng: Rng,
): number[] => {
  if (missingLayouts(tracks, ownedTrackIds) > 0)
    throw new Error("Not enough layouts for a championship.");
  const layoutsByTrack = ownedTracks(tracks, ownedTrackIds).map((track) =>
    shuffle(track.layouts, rng).map(({ id }) => id),
  );

  const calendar: number[] = [];
  let previous: number[] | undefined;
  for (let pass = 0; calendar.length < ROUNDS; pass++) {
    const order = shuffle(layoutsByTrack, rng);
    if (order[0] === previous) order.push(order.shift()!);
    calendar.push(...order.map((layouts) => layouts[pass % layouts.length]!));
    previous = order.at(-1);
  }
  return calendar.slice(0, ROUNDS);
};
