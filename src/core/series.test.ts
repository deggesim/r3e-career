import { describe, expect, it } from "vitest";
import { SERIES, seriesOf } from "./series";

describe("the ladder", () => {
  it("has 79 series, each with its own id and class", () => {
    expect(new Set(SERIES.map(({ id }) => id)).size).toBe(79);
    expect(new Set(SERIES.map(({ classId }) => classId)).size).toBe(79);
    const perLevel = [1, 2, 3, 4, 5].map(
      (level) => SERIES.filter((series) => series.level === level).length,
    );
    expect(perLevel).toEqual([8, 18, 21, 21, 11]);
  });

  it("finds a series by id and refuses an unknown one", () => {
    expect(seriesOf("dtm-1992")).toMatchObject({
      classId: 3499,
      level: 3,
      family: "historic-dtm",
    });
    expect(() => seriesOf("nope")).toThrow("nope");
  });
});
