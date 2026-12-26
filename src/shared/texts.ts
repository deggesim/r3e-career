/** Every text of the interface, so that a translation needs one file. */
export const texts = {
  appName: "R3E Career",
  disclaimer: "Unofficial app, not affiliated with KW Studios.",
  loading: "Looking for RaceRoom…",
  locate: "Locate RaceRoom…",
  wrongFolder: (folder: string) =>
    `RaceRoom is not in ${folder}. Choose the folder named “RaceRoom Racing Experience”.`,
  searchAgain: "Search again",
  importResult: "Import from file…",
  resultFiles: "RaceRoom results",
  unknownCommand: "This version of the app cannot do that.",
  noCareer: "There is no career open.",
  invalidCareer: "Enter a name, your tracks and a race length in minutes.",
  missingLayouts: (missing: number) =>
    `You need ${missing} more track layouts to start a career.`,
  noRaceWaiting: "No race is waiting for a result.",
  notAResult: "This file is not a RaceRoom race result.",
  unrelatedResult:
    "This result is not from the race the career is waiting for.",
  saveFailed: (reason: string) => `The career could not be saved: ${reason}`,
  imported: {
    title: "Race result imported",
    body: (
      round: number,
      position: number | null,
      trustChange: number,
      trust: number,
    ) =>
      `Round ${round}: ${position === null ? "not classified" : `P${position}`}. Trust ${trustChange > 0 ? "+" : ""}${trustChange}, now ${trust}.`,
  },
  falseStart: {
    title: "Race not counted",
    body: "You left before the first lap: you can race this round again.",
  },
  notFound: {
    title: "RaceRoom is not where Steam usually puts it",
    help: "Choose the folder named “RaceRoom Racing Experience”. You only need to do this once.",
    searched: "Folders already checked",
    noSteam: "Steam was not found on this computer.",
  },
  outdated: {
    title: (series: string) => `This RaceRoom does not have the ${series} yet`,
    help: "Update the game in Steam, then search again.",
    folder: "Installed in",
  },
  ready: (driverName: string, season: number) =>
    `${driverName}, season ${season}. The screens of the career arrive in the next version.`,
  entryList: {
    title: (series: string) => `${series} entry list`,
    summary: (cars: number, teams: number, tracks: number) =>
      `${cars} cars and ${teams} teams, read from your RaceRoom. ${tracks} tracks can hold them.`,
    next: "One of these seats will be yours: contracts arrive in the next version.",
    number: "Car",
    driver: "Driver",
    team: "Team",
  },
};
