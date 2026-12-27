import type { AiLevelSuggestion } from "../core/aiLevel";
import type { CareerMessage } from "../core/career";
import type { Difference } from "../core/matchResult";

const signed = (value: number) => `${value > 0 ? "+" : ""}${value}`;
const placeOf = (position: number | null) =>
  position === null ? "not classified" : `P${position}`;
const count = (value: number, one: string, many = `${one}s`) =>
  `${value} ${value === 1 ? one : many}`;

type Params = CareerMessage["params"];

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
      `Round ${round}: ${placeOf(position)}. Trust ${signed(trustChange)}, now ${trust}.`,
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
  position: placeOf,
  signed,
  topTarget: (target: number) => `Top ${target}`,
  outOf100: (value: number) => `${value} / 100`,
  unknownLayout: (layoutId: number) => `Layout ${layoutId}`,
  fromBackup:
    "The last save was damaged, so its backup was opened. The latest change may be missing.",
  screens: {
    label: "Screens",
    home: "Home",
    season: "Season",
    contracts: "Contracts",
    driver: "Driver",
  },
  newCareer: {
    title: "Start a career",
    series: (series: string, cars: number, teams: number) =>
      `${series}: ${cars} cars and ${teams} teams, read from your RaceRoom.`,
    problems: {
      "career-too-new":
        "Your saved career comes from a newer version of this app, so it was not opened. Update the app to continue it. Starting a new career moves it to the archive.",
      "career-damaged":
        "Your saved career and its backup are damaged, so they were not opened. Starting a new career moves the save to the archive.",
    },
    replaces: (driverName: string) =>
      `This ends the career of ${driverName}. Its file moves to the archive folder, but the app cannot open it again.`,
    driverName: "Driver name",
    raceMinutes: "Race length in minutes",
    raceHelp: "The same for every race of the career.",
    tracks: "Tracks you own",
    tracksHelp:
      "The app cannot see what you bought in RaceRoom. Races only take place on the tracks you tick here.",
    all: "Select all",
    none: "Select none",
    start: "Start the career",
    keep: "Keep the current career",
  },
  home: {
    offersTitle: (season: number) => `Season ${season}: choose a team`,
    offers: (offers: number) =>
      `${count(offers, "team wants", "teams want")} you in the car.`,
    seeOffers: "See the offers",
    levelTitle: "Set the AI level",
    level: "It is the last step before the first race of the season.",
    setLevel: "Set the AI level",
    finishedTitle: (season: number) => `Season ${season} is over`,
    finished: (position: number, team: string) =>
      `You finished P${position} in the championship with ${team}.`,
    seeSummary: "See the season",
    nextSeason: (season: number) => `Start season ${season}`,
    round: (round: number, rounds: number) => `Round ${round} of ${rounds}`,
    sessions: (
      race: number,
      practice: number,
      qualifying: number,
      level: number,
    ) =>
      `${race} minutes of race, after ${practice} of practice and ${qualifying} of qualifying. AI level ${level}.`,
    race: "Race",
    waiting: "Waiting for the result",
    starting:
      "Starting the race in RaceRoom. If the game is closed, this takes a minute or two.",
    automatic:
      "The race is in RaceRoom. The result arrives here by itself when you finish.",
    guided:
      "If the race did not start by itself, set it up in RaceRoom’s menu like this. Or close RaceRoom, cancel, and press Race again.",
    cancel: "Cancel",
    target: "Team target",
    trust: "Trust",
    renewal: (trust: number) =>
      `The team offers a new contract from ${trust} up.`,
    standings: "Around you in the championship",
    mail: "Mail",
    noMail: "No messages yet.",
    markRead: "Mark as read",
  },
  setup: {
    track: "Track",
    car: "Car",
    livery: "Livery",
    level: "AI level",
    opponents: "Opponents",
    practice: "Practice",
    qualifying: "Qualifying",
    race: "Race",
    minutes: (minutes: number) => `${minutes} minutes`,
  },
  doubtful: {
    title: "Is this the race you drove for the team?",
    differences: {
      livery: "The car was not the one in your contract.",
      grid: "The grid was not the full entry list, once each.",
    } satisfies Record<Difference, string>,
    accept: "Count it",
    refuse: "Ignore it",
  },
  debrief: {
    title: (round: number) => `Round ${round}: your result`,
    result: "Result",
    trust: "Trust",
    championship: "Championship",
    reason: (target: number, position: number | null, change: number) => {
      if (position === null)
        return "A race without a classified finish always costs 10 points of trust.";
      const places = Math.abs(target - position);
      if (places === 0) return "Exactly the place the team asked for.";
      const side = position < target ? "better" : "worse";
      const limit =
        places > Math.abs(change)
          ? ` One race never moves trust by more than ${Math.abs(change)}.`
          : "";
      return `${count(places, "place")} ${side} than the target, P${target}.${limit}`;
    },
    moved: (before: number, after: number) =>
      before === after ? `P${after}, as before` : `P${before} → P${after}`,
  },
  mail: {
    "race-comment": ({ position, target }: Params) => {
      if (position === undefined)
        return "We need you at the finish. A car that is not classified brings nothing home.";
      return Number(position) <= Number(target)
        ? `P${position}: that is what we signed you for.`
        : `P${position} is not enough. We expect the top ${target}.`;
    },
    "trust-low": ({ trust }: Params) =>
      `Trust is down to ${trust}. If it stays there, we will not offer you a new contract.`,
    "season-summary": ({ finalPosition, target, reputationChange }: Params) =>
      `You finished the season P${finalPosition}, with a target of top ${target}. Reputation ${signed(Number(reputationChange))}.`,
    "offers-open": ({ offers }: Params) =>
      `The market is open: ${count(Number(offers), "offer")} for you.`,
  } satisfies Record<CareerMessage["kind"], (params: Params) => string>,
  mailFrom: (season: number, round?: number) =>
    round === undefined
      ? `Season ${season}`
      : `Season ${season}, round ${round + 1}`,
  standings: {
    position: "Pos.",
    number: "Car",
    driver: "Driver",
    team: "Team",
    points: "Points",
  },
  season: {
    title: (season: number) => `Season ${season}`,
    calendar: "Calendar",
    round: "Round",
    track: "Track",
    result: "Result",
    trust: "Trust",
    next: "Next",
    waiting: "Waiting for the result",
    standings: "Championship",
    noStandings: "The standings start with the first race.",
    summary: "How it went",
    final: "Championship",
    target: "Target",
    trustAtEnd: "Trust",
    reputation: "Reputation",
    lowerLevel: (level: number) =>
      `Even the easiest target was out of reach, so the AI level, ${level}, was probably too high for you. Set a lower one next season.`,
  },
  contracts: {
    offers: (season: number) => `Offers for season ${season}`,
    choose:
      "You take the seat of the driver named here, for the whole season. You cannot change team before it ends.",
    current: "Your contract",
    renewal: "Your current team",
    seatOf: (driver: string) => `Seat of ${driver}`,
    target: "Target",
    prestige: "Prestige",
    sign: (team: string) => `Sign with ${team}`,
    level: "AI level",
    levelHelp: (min: number, max: number) =>
      `From ${min} to ${max}. You can correct it until the second result of the season.`,
    locked: (level: number) => `${level}, fixed until the end of the season.`,
    lastLevel: (level: number) => `Last season you raced at ${level}.`,
    confirm: "Confirm the level",
    suggestion: ({ level, source, samples }: AiLevelSuggestion) =>
      ({
        calendar: `Suggested: ${level}, from your best laps on ${count(samples, "layout")} of this season.`,
        class: `Suggested: ${level}, from your best laps with this car on ${count(samples, "layout")}.`,
        any: `Suggested: ${level}, from your best laps with other cars, ${count(samples, "combination")} of car and layout.`,
        default: `Suggested: ${level}, a starting point. RaceRoom has no laps of yours to compare with the AI yet.`,
      })[source],
  },
  driver: {
    reputation: "Reputation",
    reputationHelp:
      "It changes at the end of a season. The higher it is, the better the teams that call.",
    totals: "Career totals",
    seasons: "Seasons finished",
    titles: "Titles",
    targets: "Targets met",
    best: "Best championship",
    history: "Past seasons",
    noHistory: "Your first season is still running.",
    season: "Season",
    team: "Team",
    level: "AI level",
    result: "Result",
    target: "Target",
    trust: "Trust",
    none: "–",
    newCareer: "Start a new career…",
  },
};
