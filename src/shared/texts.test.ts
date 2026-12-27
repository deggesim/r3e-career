import { expect, it } from "vitest";
import { moneyText, percentText } from "./texts";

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
