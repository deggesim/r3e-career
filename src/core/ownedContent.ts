import type { CareerCatalog } from "./catalog";

/** A list of the owned content page: the number it shows, and the addresses of its pictures. */
export type Listed = { declared: number; pictures: string[] };
export type OwnedPictures = { cars: Listed; tracks: Listed };
export type Count = { read: number; declared: number };
export type OwnedContent = {
  ownedCarIds: number[];
  ownedTrackIds: number[];
  cars: Count;
  tracks: Count;
};

/** The ids are in the names of the pictures: from the game's cache, or from RaceRoom's site. */
export const PICTURE_IDS = {
  cars: /(?:carlivery_image_|Livery:)(\d+)/,
  tracks: /(?:track_fullsizesignatureimage_|Track:)(\d+)/,
};

export const idsOf = (pictures: string[], pattern: RegExp): number[] => [
  ...new Set(
    pictures.flatMap((picture) => {
      const id = pattern.exec(picture)?.[1];
      return id ? [Number(id)] : [];
    }),
  ),
];

export const ownedFrom = (
  { cars, tracks }: OwnedPictures,
  catalog: CareerCatalog,
): OwnedContent => {
  const liveries = idsOf(cars.pictures, PICTURE_IDS.cars);
  const trackIds = idsOf(tracks.pictures, PICTURE_IDS.tracks);
  const carOf = new Map(
    catalog.series.flatMap(({ seats }) =>
      seats.map(({ liveryId, carId }) => [liveryId, carId]),
    ),
  );
  return {
    ownedCarIds: [
      ...new Set(
        liveries.flatMap((id) => (carOf.has(id) ? [carOf.get(id)!] : [])),
      ),
    ],
    ownedTrackIds: trackIds.filter((id) =>
      catalog.tracks.some((track) => track.id === id),
    ),
    cars: { read: liveries.length, declared: cars.declared },
    tracks: { read: trackIds.length, declared: tracks.declared },
  };
};
