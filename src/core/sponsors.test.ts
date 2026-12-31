import { expect, it } from "vitest";
import { SPONSOR_GOALS } from "./ladder";
import { brandOf, BRANDS, sponsorsOf } from "./sponsors";

it("has 24 brands, three for each trade, with their name as id", () => {
  expect(new Set(BRANDS.map(({ id }) => id)).size).toBe(24);
  const trades = Map.groupBy(BRANDS, ({ trade }) => trade);
  expect([...trades.values()].map(({ length }) => length)).toEqual(
    Array(8).fill(3),
  );
  for (const { id, name } of BRANDS) expect(id).toBe(name.toLowerCase());
});

it("draws four different brands, always the same for a winter", () => {
  for (let year = 2026; year < 2046; year++) {
    const drawn = sponsorsOf("seed", year);
    expect(new Set(Object.values(drawn)).size).toBe(4);
    expect(sponsorsOf("seed", year)).toEqual(drawn);
  }
});

it("can give any goal to any brand", () => {
  const winters = Array.from({ length: 1000 }, (_, i) => sponsorsOf("s", i));
  for (const goal of SPONSOR_GOALS)
    expect(new Set(winters.map((each) => each[goal].id)).size).toBe(24);
});

it("keeps the old name of a goal without a brand, or with an unknown one", () => {
  expect(brandOf({})).toBeUndefined();
  expect(brandOf({ sponsor: "reliability" })?.id).toBe("kelthram");
  expect(brandOf({ sponsor: "clean" })?.id).toBe("dromvaska");
  expect(brandOf({ sponsor: "results" })?.id).toBe("ostrellon");
  expect(brandOf({ sponsor: "podium" })?.id).toBe("vostrune");
  expect(brandOf({ sponsor: "clean", sponsorId: "gone" })?.id).toBe(
    "dromvaska",
  );
  expect(brandOf({ sponsor: "clean", sponsorId: "tavorsk" })?.id).toBe(
    "tavorsk",
  );
});
