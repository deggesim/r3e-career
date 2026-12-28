import { describe, expect, it } from "vitest";
import { drawCalendar, missingLayouts } from "./calendar";
import { careerCatalog } from "./fixtures";
import { createRng } from "./random";

const { tracks } = careerCatalog;
const trackOf = (layoutId: number) =>
  tracks.find((track) => track.layouts.some(({ id }) => id === layoutId))?.id;
const draw = (ownedTrackIds: number[], key = "calendar") =>
  drawCalendar(tracks, ownedTrackIds, createRng(key));

describe("drawCalendar", () => {
  it("visits 8 different tracks when the player owns enough", () => {
    const calendar = draw(tracks.map(({ id }) => id));
    expect(calendar).toHaveLength(8);
    expect(new Set(calendar.map(trackOf)).size).toBe(8);
  });

  it("comes back to a track with its other layout, never twice in a row", () => {
    for (let i = 0; i < 200; i++) {
      const calendar = draw([100, 101, 102], `calendar ${i}`);
      const visited = calendar.map(trackOf);
      expect(
        visited.every((track, round) => track !== visited[round - 1]),
      ).toBe(true);
      expect(new Set(calendar).size).toBe(6);
    }
  });

  it("uses only owned tracks, and needs 4 layouts", () => {
    expect(new Set(draw([100, 105]).map(trackOf))).toEqual(new Set([100, 105]));
    expect(missingLayouts(tracks, [100, 105])).toBe(0);
    expect(missingLayouts(tracks, [100, 999])).toBe(2);
    expect(() => draw([100])).toThrow("Not enough layouts");
  });

  it("works with a single track that has enough layouts", () => {
    const only = [
      {
        id: 1,
        name: "Ring",
        layouts: [1, 2, 3, 4].map((id) => ({ id, name: `${id}`, maxCars: 30 })),
      },
    ];
    expect(new Set(drawCalendar(only, [1], createRng("one")))).toEqual(
      new Set([1, 2, 3, 4]),
    );
  });
});
