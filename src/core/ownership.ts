import { missingLayouts, ownedTracks } from "./calendar";
import type { Career, Offer, Round } from "./careerYear";
import { seatsOf, type CareerCatalog } from "./catalog";
import { createRng, shuffle } from "./random";
import { seriesOf, type Level } from "./series";

export type Owned = Pick<Career, "ownedCarIds" | "ownedTrackIds">;

/** A career starts only with a car of level 1. */
export const ownsCarOf = (
  level: Level,
  ownedCarIds: number[],
  { series }: CareerCatalog,
): boolean =>
  series.some(
    ({ id, seats }) =>
      seriesOf(id).level === level &&
      seats.some(({ carId }) => ownedCarIds.includes(carId)),
  );

/** Why a career cannot go on with only this: nothing to race, or no seat to offer. */
export const ownershipProblem = (
  { ownedCarIds, ownedTrackIds }: Owned,
  catalog: CareerCatalog,
): string | undefined => {
  if (missingLayouts(catalog.tracks, ownedTrackIds) > 0)
    return "not enough layouts are owned";
  return ownsCarOf(1, ownedCarIds, catalog)
    ? undefined
    : "no level 1 car is owned";
};

/** False also when the game no longer has the livery. */
export const isCarOwned = (
  { ownedCarIds }: Owned,
  { seriesId, contract }: Offer,
  catalog: CareerCatalog,
): boolean =>
  seatsOf(catalog, seriesId).some(
    ({ liveryId, carId }) =>
      liveryId === contract.liveryId && ownedCarIds.includes(carId),
  );

/** Gives another owned layout to the races still to run on one that cannot be used any more. */
export const replaceLostLayouts = <
  T extends { layoutId: number; status?: Round["status"] },
>(
  { seed, year, ownedTrackIds }: Career,
  seriesId: string,
  rounds: T[],
  catalog: CareerCatalog,
): T[] => {
  const usable = ownedTracks(catalog.tracks, ownedTrackIds).flatMap((track) =>
    track.layouts.map(({ id }) => ({ layoutId: id, trackId: track.id })),
  );
  const trackOf = (round: T | undefined) =>
    catalog.tracks.find(({ layouts }) =>
      layouts.some(({ id }) => id === round?.layoutId),
    )?.id;

  const result = [...rounds];
  rounds.forEach((round, index) => {
    // The rounds of an offer have no status
    const isToRace = (round.status ?? "scheduled") === "scheduled";
    if (!isToRace || usable.some(({ layoutId }) => layoutId === round.layoutId))
      return;
    const near = [result[index - 1], result[index + 1]].map(trackOf);
    const apart = usable.filter(({ trackId }) => !near.includes(trackId));
    const [choice] = shuffle(
      apart.length > 0 ? apart : usable,
      createRng(`${seed}:replacement:${year.number}:${seriesId}:${index}`),
    );
    if (choice) result[index] = { ...round, layoutId: choice.layoutId };
  });
  return result;
};
