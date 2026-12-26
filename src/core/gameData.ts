/** The parts of RaceRoom's r3e-data.json that the career uses. */
type GameData = {
  liveries: Record<string, Livery>;
  tracks: Record<string, Track>;
};

type Livery = {
  Id: number;
  Name: string;
  Class: number;
  TeamName: string;
  drivers?: { Forename: string; Surname: string }[];
};

type Track = {
  Id: number;
  Name: string;
  layouts: { Id: number; Name: string; MaxNumberOfVehicles: number }[];
};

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

export type CatalogTrack = {
  id: number;
  name: string;
  layouts: { id: number; name: string; maxCars: number }[];
};

export type GameCatalog = {
  seriesName: string;
  seats: Seat[];
  /** Only the layouts that suit the series and hold every seat. */
  tracks: CatalogTrack[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isGameData = (value: unknown): value is GameData =>
  isRecord(value) &&
  isRecord(value.liveries) &&
  isRecord(value.tracks) &&
  Object.values(value.tracks).every(
    (track) => isRecord(track) && Array.isArray(track.layouts),
  );

/**
 * Reads what one series needs from the text of r3e-data.json.
 * Returns null if it is not RaceRoom's data file. `seats` is empty if the
 * installed game does not have the series yet.
 */
export const readCatalog = (
  text: string,
  series: Series,
): GameCatalog | null => {
  let data: unknown;
  try {
    // trim() also removes a byte order mark, which JSON.parse rejects
    data = JSON.parse(text.trim());
  } catch {
    return null;
  }
  if (!isGameData(data)) return null;

  const seats = Object.values(data.liveries)
    .filter((livery) => livery.Class === series.classId)
    .map((livery) => ({
      liveryId: livery.Id,
      number: livery.Name,
      teamName: livery.TeamName,
      driverName: [livery.drivers?.[0]?.Forename, livery.drivers?.[0]?.Surname]
        .filter(Boolean)
        .join(" "),
    }));

  return {
    seriesName: series.name,
    seats,
    tracks: Object.values(data.tracks)
      .map((track) => ({
        id: track.Id,
        name: track.Name,
        layouts: track.layouts
          .filter(
            (layout) =>
              layout.MaxNumberOfVehicles >= seats.length &&
              !series.excludedLayouts.test(layout.Name),
          )
          .map((layout) => ({
            id: layout.Id,
            name: layout.Name,
            maxCars: layout.MaxNumberOfVehicles,
          })),
      }))
      .filter((track) => track.layouts.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
};
