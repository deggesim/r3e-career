import type { LadderSeries } from "./series";

/** The parts of RaceRoom's r3e-data.json that the career uses. */
export type GameData = {
  cars?: Record<string, { Name: string }>;
  liveries: Record<string, Livery>;
  tracks: Record<string, Track>;
};

type Livery = {
  Id: number;
  Name: string;
  Car: number;
  Class: number;
  TeamName: string;
  drivers?: { Forename: string; Surname: string }[];
};

type Track = {
  Id: number;
  Name: string;
  layouts: { Id: number; Name: string; MaxNumberOfVehicles: number }[];
};

export type CatalogTrack = {
  id: number;
  name: string;
  layouts: { id: number; name: string; maxCars: number }[];
};

/** One place on the grid. In RaceRoom the livery decides car, team and driver. */
export type CarSeat = {
  liveryId: number;
  carId: number;
  carName: string;
  number: string;
  /** Identifies the team: RaceRoom gives some teams a different id for every car. */
  teamName: string;
  driverName: string;
};

export type CatalogSeries = { id: string; seats: CarSeat[] };

export type CareerCatalog = {
  /** Only the series that the installed game can run, in the order of the ladder. */
  series: CatalogSeries[];
  /** Only the layouts that hold a full grid. */
  tracks: CatalogTrack[];
};

export const MAX_GRID = 24;
export const MIN_SEATS = 16;

/** Motorcycle layouts and ovals: none of the ladder's cars has business there. */
const EXCLUDED_LAYOUTS = /moto|speedway|^oval$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isGameData = (value: unknown): value is GameData =>
  isRecord(value) &&
  isRecord(value.liveries) &&
  isRecord(value.tracks) &&
  Object.values(value.tracks).every(
    (track) => isRecord(track) && Array.isArray(track.layouts),
  );

/** Returns null if the text is not RaceRoom's data file. */
export const parseGameData = (text: string): GameData | null => {
  let data: unknown;
  try {
    // trim() also removes a byte order mark, which JSON.parse rejects
    data = JSON.parse(text.trim());
  } catch {
    return null;
  }
  return isGameData(data) ? data : null;
};

export const driverName = (livery: Livery): string =>
  [livery.drivers?.[0]?.Forename, livery.drivers?.[0]?.Surname]
    .filter(Boolean)
    .join(" ");

/** The layouts that pass `suits`, by track name. Tracks left without layouts are dropped. */
export const readTracks = (
  data: GameData,
  suits: (name: string, maxCars: number) => boolean,
): CatalogTrack[] =>
  Object.values(data.tracks)
    .map((track) => ({
      id: track.Id,
      name: track.Name,
      layouts: track.layouts
        .filter((layout) => suits(layout.Name, layout.MaxNumberOfVehicles))
        .map((layout) => ({
          id: layout.Id,
          name: layout.Name,
          maxCars: layout.MaxNumberOfVehicles,
        })),
    }))
    .filter((track) => track.layouts.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));

const readSeats = (data: GameData, classId: number): CarSeat[] => {
  const seats = Object.values(data.liveries)
    .filter((livery) => livery.Class === classId)
    .map((livery) => ({
      liveryId: livery.Id,
      carId: livery.Car,
      carName: data.cars?.[livery.Car]?.Name ?? "",
      number: livery.Name,
      teamName: livery.TeamName,
      driverName: driverName(livery),
    }));
  // With a single team there would be no strong and weak seats: each driver is a team
  return new Set(seats.map((seat) => seat.teamName)).size === 1
    ? seats.map((seat) => ({ ...seat, teamName: seat.driverName }))
    : seats;
};

/** Returns null if the text is not RaceRoom's data file. */
export const readCareerCatalog = (
  text: string,
  ladder: LadderSeries[],
): CareerCatalog | null => {
  const data = parseGameData(text);
  if (!data) return null;
  return {
    series: ladder
      .map(({ id, classId }) => ({ id, seats: readSeats(data, classId) }))
      .filter(({ seats }) => seats.length >= MIN_SEATS),
    tracks: readTracks(
      data,
      (name, maxCars) => maxCars >= MAX_GRID && !EXCLUDED_LAYOUTS.test(name),
    ),
  };
};

/**
 * The car of every livery in the game's data, by livery id. A series too small for the catalog
 * has its liveries here: a championship already signed goes on with them.
 */
export const readInstalledCars = (text: string): Map<number, number> =>
  new Map(
    Object.values(parseGameData(text)?.liveries ?? {}).map(({ Id, Car }) => [
      Id,
      Car,
    ]),
  );

export const seatsOf = (catalog: CareerCatalog, seriesId: string): CarSeat[] =>
  catalog.series.find(({ id }) => id === seriesId)?.seats ?? [];
