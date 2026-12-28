import type { CareerCatalog } from "./catalog";
import type { GameCatalog } from "./gameData";
import type { RaceEntry, RaceReport } from "./raceReport";
import { CLIO_CUP, seriesOf } from "./series";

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

/** The livery id before the first of each series. */
const CAREER_SERIES = [
  { id: "clio-cup", base: 1000 },
  { id: "mazda-mx5-cup", base: 2000 },
  { id: "porsche-944-turbo-cup", base: 3000 },
  { id: "bmw-m2-cup", base: 4000 },
  { id: "alpine-a110-cup", base: 5000 },
];

/** 5 series of 24 seats in 8 teams of 3, two cars a series, and the tracks of `testCatalog`. */
export const careerCatalog: CareerCatalog = {
  series: CAREER_SERIES.map(({ id, base }) => ({
    id,
    seats: Array.from({ length: 24 }, (_, index) => {
      const liveryId = base + index + 1;
      const carId = index < 12 ? base : base + 50;
      return {
        liveryId,
        carId,
        carName: `Car ${carId}`,
        number: `#${liveryId}`,
        teamName: `Team ${Math.floor(index / 3) + 1}`,
        driverName: `Driver ${liveryId}`,
      };
    }),
  })),
  tracks: testCatalog.tracks,
};

/** `careerCatalog` in the shape of RaceRoom's data file. */
export const careerGameText = (): string => {
  const seats = careerCatalog.series.flatMap(({ id, seats }) =>
    seats.map((seat) => ({ ...seat, classId: seriesOf(id).classId })),
  );
  return JSON.stringify({
    cars: Object.fromEntries(
      seats.map(({ carId, carName }) => [carId, { Id: carId, Name: carName }]),
    ),
    liveries: Object.fromEntries(
      seats.map((seat) => {
        const [Forename, Surname] = seat.driverName.split(" ");
        return [
          seat.liveryId,
          {
            Id: seat.liveryId,
            Name: seat.number,
            Car: seat.carId,
            Class: seat.classId,
            TeamName: seat.teamName,
            drivers: [{ Forename, Surname }],
          },
        ];
      }),
    ),
    tracks: Object.fromEntries(
      careerCatalog.tracks.map((track) => [
        track.id,
        {
          Id: track.id,
          Name: track.name,
          layouts: track.layouts.map((layout) => ({
            Id: layout.id,
            Name: layout.name,
            MaxNumberOfVehicles: layout.maxCars,
          })),
        },
      ]),
    ),
  });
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
