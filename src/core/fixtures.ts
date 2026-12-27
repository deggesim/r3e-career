import type { GameCatalog } from "./gameData";
import type { RaceEntry, RaceReport } from "./raceReport";
import { CLIO_CUP } from "./series";

/** Invented content in the shape of RaceRoom's data file, for tests only. */
export const gameDataText = (
  classId = CLIO_CUP.classId,
  /** Tracks 100, 101… with layouts 200, 201…: a career needs at least 4 layouts. */
  extraTracks = 0,
): string =>
  JSON.stringify({
    liveries: {
      "1": {
        Id: 1,
        Name: "#7",
        Class: classId,
        Team: 50,
        TeamName: "North Team",
        drivers: [{ Forename: "Ada", Surname: "Berg" }],
      },
      "2": {
        Id: 2,
        Name: "#8",
        Class: classId,
        Team: 52,
        TeamName: "North Team",
        drivers: [{ Forename: "", Surname: "Costa" }],
      },
      "3": {
        Id: 3,
        Name: "#9",
        Class: 999,
        Team: 51,
        TeamName: "Other Team",
        drivers: [],
      },
    },
    tracks: {
      ...Object.fromEntries(
        Array.from({ length: extraTracks }, (_, index) => [
          100 + index,
          {
            Id: 100 + index,
            Name: `Track ${index}`,
            layouts: [
              {
                Id: 200 + index,
                Name: "Long",
                Track: 100 + index,
                MaxNumberOfVehicles: 30,
              },
            ],
          },
        ]),
      ),
      "20": {
        Id: 20,
        Name: "Zeta Ring",
        layouts: [
          { Id: 21, Name: "Grand Prix", Track: 20, MaxNumberOfVehicles: 30 },
        ],
      },
      "10": {
        Id: 10,
        Name: "Alpha Park",
        layouts: [
          { Id: 11, Name: "Short", Track: 10, MaxNumberOfVehicles: 16 },
        ],
      },
    },
  });

/** 12 seats in 4 teams of 3 cars, and 10 tracks with 2 layouts each. */
export const testCatalog: GameCatalog = {
  seriesName: CLIO_CUP.name,
  seats: Array.from({ length: 12 }, (_, index) => ({
    liveryId: index + 1,
    number: `#${index + 1}`,
    teamName: `Team ${Math.floor(index / 3) + 1}`,
    driverName: `Driver ${index + 1}`,
  })),
  tracks: Array.from({ length: 10 }, (_, index) => ({
    id: 100 + index,
    name: `Track ${index}`,
    layouts: [
      { id: 200 + index * 2, name: "Long", maxCars: 30 },
      { id: 201 + index * 2, name: "Short", maxCars: 30 },
    ],
  })),
};

/** A finished race of 10 laps, best livery first. Only the player has a user id. */
export const raceResult = (
  order: number[],
  playerLiveryId: number,
  changes: Record<number, Partial<RaceEntry>> = {},
): RaceReport => ({
  layoutId: 200,
  entries: order.map((liveryId, index) => ({
    liveryId,
    carId: CLIO_CUP.carId,
    driverName: `Driver ${liveryId}`,
    userId: liveryId === playerLiveryId ? 42 : undefined,
    laps: 10,
    raceTimeMs: 900_000 + index * 1000,
    bestLapMs: 90_000,
    ...changes[liveryId],
  })),
});

/** A report written back in the shape of RaceRoom's result file. */
export const resultFileText = ({ layoutId, entries }: RaceReport): string =>
  JSON.stringify({
    event: { layoutId },
    drivers: entries.map((entry, index) => ({
      liveryId: entry.liveryId,
      carId: entry.carId,
      name: entry.driverName,
      userId: entry.userId ?? -1,
      place: index + 1,
      totalLaps: entry.laps,
      raceTimeMs: entry.raceTimeMs ?? -1,
      bestLapTimeMs: entry.bestLapMs ?? -1,
      qualTimeMs: entry.qualifyingMs ?? -1,
    })),
  });
