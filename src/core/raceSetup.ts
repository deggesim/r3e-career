/** A single race against the AI. */
export type RaceSetup = {
  layoutId: number;
  classId: number;
  carId: number;
  liveryId: number;
  /** From 80 to 120, or RaceRoom's adaptive level. */
  aiLevel: number | "adaptive";
  /** A number lets the game draw the rivals, a list names their liveries. */
  opponents: number | number[];
  /** Career races are timed. Laps are for quick tests. */
  race: { laps: number } | { minutes: number };
  practiceMinutes: number;
  /** 0 means no qualifying: the player then starts from `gridPosition`. */
  qualifyingMinutes: number;
  gridPosition: number;
  /** Without it the race has a rolling start. */
  standing?: boolean;
};

const ADAPTIVE = -1;
const MINUTES = 0;
const LAPS = 1;
const ROLLING = 0;
const STANDING = 1;

/**
 * The address RaceRoom's own menu opens when the player presses Start.
 *
 * Recorded on 26 December 2026 twice, with a rolling start and full damage: a race in
 * laps without qualifying, and a timed race with practice and qualifying. The other
 * values are copied from those recordings: record again before changing one, because
 * the game does not document them. The list of rival liveries is not in the recordings:
 * the menu's own code sends it, read on 27 December 2026.
 * The standing start was recorded on 1 January 2027.
 */
export const raceAddress = (setup: RaceSetup): string => {
  const timed = "minutes" in setup.race;
  const rivals = Array.isArray(setup.opponents) ? setup.opponents : [];
  const EventSettings = {
    Car: setup.carId,
    CarClass: setup.classId,
    CarLivery: setup.liveryId,
    CutTrackRules: 1,
    Difficulty: setup.aiLevel === "adaptive" ? ADAPTIVE : setup.aiLevel,
    FlagSystem: 3,
    FuelUse: 1,
    // The menu sends it only without qualifying
    ...(setup.qualifyingMinutes === 0
      ? { GridPosition: setup.gridPosition }
      : {}),
    MandatoryPitStopsEnabled: false,
    MinimumPitStopDuration: 0,
    MoodName: "random",
    NumberOfOpponents:
      typeof setup.opponents === "number" ? setup.opponents : rivals.length,
    OpponentCarLiveryFilter: rivals,
    PracticeSessionLength: setup.practiceMinutes,
    // 0 in both recordings: the length alone says whether there is a qualifying
    QualifyingSessionLength: setup.qualifyingMinutes,
    QualifyingSessionType: 0,
    Race1SessionLength:
      "minutes" in setup.race ? setup.race.minutes : setup.race.laps,
    Race2GridOrder: 0,
    Race2SessionLength: 0,
    RaceSessionLengthType: timed ? MINUTES : LAPS,
    StartMode: setup.standing ? STANDING : ROLLING,
    // The menu sends it only for timed races
    ...(timed ? { TimedSessionFinalLap: false } : {}),
    TimeOfDay: 2,
    TimeOfDayMultiplier: 1,
    TireWear: 1,
    TrackLayout: setup.layoutId,
    VisualDamage: 2,
  };
  const data = {
    SingleRaceSettingsNew: {
      EventSettings,
      Preset: -1,
      TrackLayout: setup.layoutId,
    },
  };
  return `rrre://run?data=${encodeURIComponent(JSON.stringify(data))}`;
};
