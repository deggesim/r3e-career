import { expect, it } from "vitest";
import {
  averageText,
  dateText,
  gapText,
  moneyText,
  percentText,
  timeText,
} from "./texts";

it("writes amounts in the language of the player", () => {
  expect(moneyText("en", 5019)).toBe("€5,019");
  expect(moneyText("en", -2510, true)).toBe("-€2,510");
  expect(moneyText("en", 1500, true)).toBe("+€1,500");
  expect(moneyText("en", -0, true)).toBe("€0");
  // Italian leaves four digits together, unless told otherwise: "1500 €" next to "24.300 €"
  expect(moneyText("it", 1500).replace(/\s/g, " ")).toBe("1.500 €");
});

it("writes a share in the language of the player", () => {
  expect(percentText("it", 0.5)).toBe("50%");
  expect(percentText("de", 0.3).replace(/\s/g, " ")).toBe("30 %");
});

it("writes times as RaceRoom does", () => {
  expect(timeText(89_219)).toBe("1:29.219");
  expect(timeText(59_034)).toBe("0:59.034");
  expect(timeText(3_723_456)).toBe("1:02:03.456");
  expect(gapText(1386)).toBe("+1.386");
  expect(gapText(0)).toBe("+0.000");
  expect(gapText(62_345)).toBe("+1:02.345");
  // A penalty given after the race
  expect(gapText(-1386)).toBe("-1.386");
});

it("writes a date in the language of the player, whatever the time zone", () => {
  expect(dateText("en", "2027-03-07", "long")).toBe("Sunday 7 March 2027");
  expect(dateText("en", "2027-03-07", "short")).toBe("7 Mar");
  expect(dateText("it", "2027-03-07", "long")).toBe("domenica 7 marzo 2027");
  expect(dateText("de", "2027-03-07", "long")).toBe("Sonntag, 7. März 2027");
  expect(dateText("fr", "2027-03-07", "short")).toBe("7 mars");
});

it("writes an average with one decimal", () => {
  expect(averageText("en", 3)).toBe("3.0");
  expect(averageText("it", 11 / 3)).toBe("3,7");
});
