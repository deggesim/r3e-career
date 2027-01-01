import { expect, it } from "vitest";
import { raceAddress, type RaceSetup } from "./raceSetup";

/** What RaceRoom's menu sent for 2 laps of Monza Junior with 29 adaptive opponents. */
const RECORDED_LAPS =
  "rrre://run?data=%7B%22SingleRaceSettingsNew%22%3A%7B%22EventSettings%22%3A%7B%22Car%22%3A7845%2C%22CarClass%22%3A7844%2C%22CarLivery%22%3A7970%2C%22CutTrackRules%22%3A1%2C%22Difficulty%22%3A-1%2C%22FlagSystem%22%3A3%2C%22FuelUse%22%3A1%2C%22GridPosition%22%3A6%2C%22MandatoryPitStopsEnabled%22%3Afalse%2C%22MinimumPitStopDuration%22%3A0%2C%22MoodName%22%3A%22random%22%2C%22NumberOfOpponents%22%3A29%2C%22OpponentCarLiveryFilter%22%3A%5B%5D%2C%22PracticeSessionLength%22%3A0%2C%22QualifyingSessionLength%22%3A0%2C%22QualifyingSessionType%22%3A0%2C%22Race1SessionLength%22%3A2%2C%22Race2GridOrder%22%3A0%2C%22Race2SessionLength%22%3A0%2C%22RaceSessionLengthType%22%3A1%2C%22StartMode%22%3A0%2C%22TimeOfDay%22%3A2%2C%22TimeOfDayMultiplier%22%3A1%2C%22TireWear%22%3A1%2C%22TrackLayout%22%3A1672%2C%22VisualDamage%22%3A2%7D%2C%22Preset%22%3A-1%2C%22TrackLayout%22%3A1672%7D%7D";

/** Clio Cup at Monza Junior: AI 96, 19 opponents, 10 minutes of practice and qualifying, a 20-minute race. */
const RECORDED_TIMED =
  "rrre://run?data=%7B%22SingleRaceSettingsNew%22%3A%7B%22EventSettings%22%3A%7B%22Car%22%3A14164%2C%22CarClass%22%3A14240%2C%22CarLivery%22%3A14259%2C%22CutTrackRules%22%3A1%2C%22Difficulty%22%3A96%2C%22FlagSystem%22%3A3%2C%22FuelUse%22%3A1%2C%22MandatoryPitStopsEnabled%22%3Afalse%2C%22MinimumPitStopDuration%22%3A0%2C%22MoodName%22%3A%22random%22%2C%22NumberOfOpponents%22%3A19%2C%22OpponentCarLiveryFilter%22%3A%5B%5D%2C%22PracticeSessionLength%22%3A10%2C%22QualifyingSessionLength%22%3A10%2C%22QualifyingSessionType%22%3A0%2C%22Race1SessionLength%22%3A20%2C%22Race2GridOrder%22%3A0%2C%22Race2SessionLength%22%3A0%2C%22RaceSessionLengthType%22%3A0%2C%22StartMode%22%3A0%2C%22TimedSessionFinalLap%22%3Afalse%2C%22TimeOfDay%22%3A2%2C%22TimeOfDayMultiplier%22%3A1%2C%22TireWear%22%3A1%2C%22TrackLayout%22%3A1672%2C%22VisualDamage%22%3A2%7D%2C%22Preset%22%3A-1%2C%22TrackLayout%22%3A1672%7D%7D";

/** Clio Cup at Monza Junior: AI 95, 18 opponents, a 5-minute race from second on a standing start. */
const RECORDED_STANDING =
  "rrre://run?data=%7B%22SingleRaceSettingsNew%22%3A%7B%22EventSettings%22%3A%7B%22Car%22%3A14164%2C%22CarClass%22%3A14240%2C%22CarLivery%22%3A14259%2C%22CutTrackRules%22%3A1%2C%22Difficulty%22%3A95%2C%22FlagSystem%22%3A3%2C%22FuelUse%22%3A1%2C%22GridPosition%22%3A2%2C%22MandatoryPitStopsEnabled%22%3Afalse%2C%22MinimumPitStopDuration%22%3A0%2C%22MoodName%22%3A%22random%22%2C%22NumberOfOpponents%22%3A18%2C%22OpponentCarLiveryFilter%22%3A%5B%5D%2C%22PracticeSessionLength%22%3A0%2C%22QualifyingSessionLength%22%3A0%2C%22QualifyingSessionType%22%3A0%2C%22Race1SessionLength%22%3A5%2C%22Race2GridOrder%22%3A0%2C%22Race2SessionLength%22%3A0%2C%22RaceSessionLengthType%22%3A0%2C%22StartMode%22%3A1%2C%22TimedSessionFinalLap%22%3Afalse%2C%22TimeOfDay%22%3A2%2C%22TimeOfDayMultiplier%22%3A1%2C%22TireWear%22%3A1%2C%22TrackLayout%22%3A1672%2C%22VisualDamage%22%3A2%7D%2C%22Preset%22%3A-1%2C%22TrackLayout%22%3A1672%7D%7D";

const laps: RaceSetup = {
  layoutId: 1672,
  classId: 7844,
  carId: 7845,
  liveryId: 7970,
  aiLevel: "adaptive",
  opponents: 29,
  race: { laps: 2 },
  practiceMinutes: 0,
  qualifyingMinutes: 0,
  gridPosition: 6,
};

const timed: RaceSetup = {
  layoutId: 1672,
  classId: 14240,
  carId: 14164,
  liveryId: 14259,
  aiLevel: 96,
  opponents: 19,
  race: { minutes: 20 },
  practiceMinutes: 10,
  qualifyingMinutes: 10,
  gridPosition: 20,
};

it("writes the same address as the game's menu for a race in laps", () => {
  expect(raceAddress(laps)).toBe(RECORDED_LAPS);
});

it("writes the same address as the game's menu for a timed race with qualifying", () => {
  expect(raceAddress(timed)).toBe(RECORDED_TIMED);
});

it("writes the same address as the game's menu for a standing start", () => {
  const standing: RaceSetup = {
    ...timed,
    aiLevel: 95,
    opponents: 18,
    race: { minutes: 5 },
    practiceMinutes: 0,
    qualifyingMinutes: 0,
    gridPosition: 2,
    standing: true,
  };
  expect(raceAddress(standing)).toBe(RECORDED_STANDING);
});

it("names the rivals, one livery each", () => {
  const address = raceAddress({ ...timed, opponents: [11, 12, 13] });
  const { EventSettings } = JSON.parse(
    decodeURIComponent(address.split("data=")[1]!),
  ).SingleRaceSettingsNew;
  expect(EventSettings.NumberOfOpponents).toBe(3);
  expect(EventSettings.OpponentCarLiveryFilter).toEqual([11, 12, 13]);
});
