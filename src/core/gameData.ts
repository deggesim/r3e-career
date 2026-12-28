import {
  driverName,
  parseGameData,
  readTracks,
  type CatalogTrack,
} from "./catalog.ts";

export type { CatalogTrack };

export type Series = {
  /** Written in the save file: never change it. */
  id: string;
  classId: number;
  carId: number;
  name: string;
  /** Names of the layouts where this car has no business. */
  excludedLayouts: RegExp;
  /** Every career race has practice and qualifying: the save does not store their length. */
  practiceMinutes: number;
  qualifyingMinutes: number;
};

/** One place on the grid. In RaceRoom the livery decides team and driver. */
export type Seat = {
  liveryId: number;
  number: string;
  /** Identifies the team: RaceRoom gives some teams a different id for every car. */
  teamName: string;
  driverName: string;
};

export type GameCatalog = {
  seriesName: string;
  seats: Seat[];
  /** Only the layouts that suit the series and hold every seat. */
  tracks: CatalogTrack[];
};

/**
 * Reads what one series needs from the text of r3e-data.json.
 * Returns null if it is not RaceRoom's data file. `seats` is empty if the
 * installed game does not have the series yet.
 */
export const readCatalog = (
  text: string,
  series: Series,
): GameCatalog | null => {
  const data = parseGameData(text);
  if (!data) return null;

  const seats = Object.values(data.liveries)
    .filter((livery) => livery.Class === series.classId)
    .map((livery) => ({
      liveryId: livery.Id,
      number: livery.Name,
      teamName: livery.TeamName,
      driverName: driverName(livery),
    }));

  return {
    seriesName: series.name,
    seats,
    tracks: readTracks(
      data,
      (name, maxCars) =>
        maxCars >= seats.length && !series.excludedLayouts.test(name),
    ),
  };
};
