/** Every text of the interface, so that a translation needs one file. */
export const texts = {
  appName: "R3E Career",
  disclaimer: "Unofficial app, not affiliated with KW Studios.",
  loading: "Looking for RaceRoom…",
  locate: "Locate RaceRoom…",
  wrongFolder: (folder: string) =>
    `RaceRoom is not in ${folder}. Choose the folder named “RaceRoom Racing Experience”.`,
  searchAgain: "Search again",
  unknownCommand: "This version of the app cannot do that.",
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
