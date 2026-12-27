import { describe, expect, it } from "vitest";
import type { Contract } from "./career";
import { testCatalog } from "./fixtures";
import { addNewTeams, drawOffers, drawPrestige } from "./offers";
import { createRng } from "./random";

const { seats } = testCatalog;
const prestige = { "Team 1": 95, "Team 2": 60, "Team 3": 40, "Team 4": 10 };
const contract = { teamName: "Team 3", liveryId: 7, target: 16 };
const draw = (
  reputation: number,
  last?: { contract: Contract; trust: number },
) => drawOffers({ seats, prestige, reputation, last }, createRng("offers"));

describe("drawPrestige", () => {
  it("gives every team a different value from 10 to 95", () => {
    const values = Object.values(drawPrestige(seats, "seed")).toSorted(
      (a, b) => a - b,
    );
    expect(values).toEqual([10, 38, 67, 95]);
  });

  it("gives a value to a team added by a game update, and keeps the others", () => {
    const newSeats = [
      ...seats,
      { liveryId: 99, number: "#99", teamName: "New Team", driverName: "" },
    ];
    const updated = addNewTeams(prestige, newSeats, "seed");
    expect(updated).toMatchObject(prestige);
    expect(updated["New Team"]).toBeGreaterThanOrEqual(10);
    expect(updated["New Team"]).toBeLessThanOrEqual(95);
  });
});

describe("drawOffers", () => {
  it("offers the two best teams within reach, with their target", () => {
    expect(draw(40).map(({ teamName, target }) => [teamName, target])).toEqual([
      ["Team 2", 10],
      ["Team 3", 10],
    ]);
    expect(draw(75).map(({ teamName, target }) => [teamName, target])).toEqual([
      ["Team 1", 5],
      ["Team 2", 10],
    ]);
  });

  it("offers a car of that team", () => {
    for (const offer of draw(75)) {
      expect(
        seats.find(({ liveryId }) => liveryId === offer.liveryId)?.teamName,
      ).toBe(offer.teamName);
    }
  });

  it("puts the renewal first, with today's target, when trust is at least 40", () => {
    expect(draw(40, { contract, trust: 40 })[0]).toEqual({
      ...contract,
      target: 10,
    });
    expect(
      draw(40, { contract, trust: 39 }).map(({ teamName }) => teamName),
    ).toEqual(["Team 2", "Team 4"]);
  });

  it("does not renew a seat that left the game", () => {
    expect(
      draw(40, { contract: { ...contract, liveryId: 999 }, trust: 90 }).map(
        ({ teamName }) => teamName,
      ),
    ).toEqual(["Team 2", "Team 4"]);
  });

  it("always has an offer: the least prestigious team takes anyone", () => {
    expect(draw(-20).map(({ teamName }) => teamName)).toEqual(["Team 4"]);
  });

  it("sells last a seat of the best team just out of reach", () => {
    // The normal reach is 45, a paid seat goes up to 65
    expect(draw(25).at(-1)).toMatchObject({
      teamName: "Team 2",
      target: 10,
      price: 22_500,
    });
    expect(draw(20).at(-1)).toMatchObject({
      teamName: "Team 2",
      price: 30_000,
    });
    // Team 1 has 95, more than 80
    expect(draw(40).every(({ price }) => price === undefined)).toBe(true);
  });

  it("does not sell a seat of the last team", () => {
    const last = {
      contract: { teamName: "Team 2", liveryId: 4, target: 10 },
      trust: 10,
    };
    expect(draw(25, last).map(({ teamName }) => teamName)).toEqual([
      "Team 3",
      "Team 4",
    ]);
  });

  it("renews a paid seat as a normal contract", () => {
    const bought = { ...contract, price: 9000 };
    expect(draw(40, { contract: bought, trust: 60 })[0]).toStrictEqual({
      ...contract,
      target: 10,
    });
  });
});
