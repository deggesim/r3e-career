import { expect, it } from "vitest";
import { raceAddress, type RaceSetup } from "./raceSetup";

/** What RaceRoom's menu sent for 2 laps of Monza Junior with 29 adaptive opponents. */
const RECORDED =
  "rrre://run?data=%7B%22SingleRaceSettingsNew%22%3A%7B%22EventSettings%22%3A%7B%22Car%22%3A7845%2C%22CarClass%22%3A7844%2C%22CarLivery%22%3A7970%2C%22CutTrackRules%22%3A1%2C%22Difficulty%22%3A-1%2C%22FlagSystem%22%3A3%2C%22FuelUse%22%3A1%2C%22GridPosition%22%3A6%2C%22MandatoryPitStopsEnabled%22%3Afalse%2C%22MinimumPitStopDuration%22%3A0%2C%22MoodName%22%3A%22random%22%2C%22NumberOfOpponents%22%3A29%2C%22OpponentCarLiveryFilter%22%3A%5B%5D%2C%22PracticeSessionLength%22%3A0%2C%22QualifyingSessionLength%22%3A0%2C%22QualifyingSessionType%22%3A0%2C%22Race1SessionLength%22%3A2%2C%22Race2GridOrder%22%3A0%2C%22Race2SessionLength%22%3A0%2C%22RaceSessionLengthType%22%3A1%2C%22StartMode%22%3A0%2C%22TimeOfDay%22%3A2%2C%22TimeOfDayMultiplier%22%3A1%2C%22TireWear%22%3A1%2C%22TrackLayout%22%3A1672%2C%22VisualDamage%22%3A2%7D%2C%22Preset%22%3A-1%2C%22TrackLayout%22%3A1672%7D%7D";

const setup: RaceSetup = {
  layoutId: 1672,
  classId: 7844,
  carId: 7845,
  liveryId: 7970,
  aiLevel: "adaptive",
  opponents: 29,
  laps: 2,
  gridPosition: 6,
};

it("writes the same address as the game's menu", () => {
  expect(raceAddress(setup)).toBe(RECORDED);
});

it("asks for a fixed AI level", () => {
  expect(decodeURIComponent(raceAddress({ ...setup, aiLevel: 96 }))).toContain('"Difficulty":96');
});
