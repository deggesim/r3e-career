/** A single race against the AI. */
export interface RaceSetup {
  layoutId: number;
  classId: number;
  carId: number;
  liveryId: number;
  /** From 80 to 120, or RaceRoom's adaptive level. */
  aiLevel: number | "adaptive";
  opponents: number;
  laps: number;
  /** Used by the game only when there is no qualifying. */
  gridPosition: number;
}

const ADAPTIVE = -1;

/**
 * The address RaceRoom's own menu opens when the player presses Start.
 *
 * Recorded on 26 December 2026 with a rolling start, full damage and a race in
 * laps. The other values are copied from that recording: record again before
 * changing one, because the game does not document them.
 */
export const raceAddress = (setup: RaceSetup): string => {
  const EventSettings = {
    Car: setup.carId,
    CarClass: setup.classId,
    CarLivery: setup.liveryId,
    CutTrackRules: 1,
    Difficulty: setup.aiLevel === "adaptive" ? ADAPTIVE : setup.aiLevel,
    FlagSystem: 3,
    FuelUse: 1,
    GridPosition: setup.gridPosition,
    MandatoryPitStopsEnabled: false,
    MinimumPitStopDuration: 0,
    MoodName: "random",
    NumberOfOpponents: setup.opponents,
    OpponentCarLiveryFilter: [],
    PracticeSessionLength: 0,
    QualifyingSessionLength: 0,
    QualifyingSessionType: 0,
    Race1SessionLength: setup.laps,
    Race2GridOrder: 0,
    Race2SessionLength: 0,
    RaceSessionLengthType: 1,
    StartMode: 0,
    TimeOfDay: 2,
    TimeOfDayMultiplier: 1,
    TireWear: 1,
    TrackLayout: setup.layoutId,
    VisualDamage: 2,
  };
  const data = { SingleRaceSettingsNew: { EventSettings, Preset: -1, TrackLayout: setup.layoutId } };
  return `rrre://run?data=${encodeURIComponent(JSON.stringify(data))}`;
};
