import { describe, expect, it } from "vitest";
import {
  proposedMinutesOf,
  raceMinutesOf,
  scaledMinutes,
  SERIES,
  seriesOf,
} from "./series";

describe("the ladder", () => {
  it("has 79 series, each with its own id and class", () => {
    expect(new Set(SERIES.map(({ id }) => id)).size).toBe(79);
    expect(new Set(SERIES.map(({ classId }) => classId)).size).toBe(79);
    const perLevel = [1, 2, 3, 4, 5].map(
      (level) => SERIES.filter((series) => series.level === level).length,
    );
    expect(perLevel).toEqual([8, 18, 21, 21, 11]);
  });

  // Ids are written in the saves: a change here breaks the careers of the players
  it("never changes the id, class, level or family of a series", () => {
    expect(
      SERIES.map(({ id, classId, level, family }) =>
        [id, classId, level, family].filter(Boolean).join(" "),
      ),
    ).toMatchInlineSnapshot(`
      [
        "clio-cup 14240 1",
        "group-2 8483 1",
        "nxt-gen-cup 13358 1",
        "mazda-mx5-cup 10977 1",
        "porsche-944-turbo-cup 11564 1",
        "porsche-964-cup 7287 1",
        "fr-junior 253 1",
        "crossle-90f 10899 1",
        "wtcc-2013 1922 2 wtcc",
        "wtcr-2018 7009 2 tcr",
        "wtcr-2019 7844 2 tcr",
        "wtcr-2020 9233 2 tcr",
        "wtcr-2021 10344 2 tcr",
        "wtcr-2022 11317 2 tcr",
        "touring-cars-cup 8660 2 tcr",
        "audi-tt-cup-2015 4680 2 audi-tt-cup",
        "audi-tt-cup-2016 5726 2 audi-tt-cup",
        "touring-classics 1712 2",
        "truck-racing 9989 2",
        "bmw-m235i-cup 6344 2",
        "bmw-m2-cup 10909 2",
        "alpine-a110-cup 13397 2",
        "cayman-gt4-trophy 6648 2",
        "gt4 5825 2",
        "group-4 7304 2",
        "tatuus-f4 4867 2",
        "wtcc-2014 3905 3 wtcc",
        "wtcc-2015 4517 3 wtcc",
        "wtcc-2016 6036 3 wtcc",
        "wtcc-2017 6309 3 wtcc",
        "carrera-cup-de-2019 7982 3 carrera-cup",
        "carrera-cup-de-2023 12015 3 carrera-cup",
        "carrera-cup-scandinavia 8165 3 carrera-cup",
        "carrera-cup-na-2024 12969 3 carrera-cup",
        "porsche-991-gt3-cup 6345 3 carrera-cup",
        "porsche-992-gt3-cup 12302 3 carrera-cup",
        "dtm-1992 3499 3 historic-dtm",
        "super-touring 1710 3",
        "cupra-e-racer 8682 3",
        "ktm-x-bow-cup 5385 3",
        "audi-tt-rs-cup 5234 3",
        "aquila-cr1-cup 255 3",
        "procar 2378 3",
        "gt2 8248 3",
        "silhouette 1717 3",
        "group-5 1708 3",
        "fr3 5652 3",
        "dtm-1995 7075 4 historic-dtm",
        "dtm-2002 13264 4 historic-dtm",
        "dtm-2021 10396 4 dtm",
        "dtm-2023 12196 4 dtm",
        "dtm-2024 12770 4 dtm",
        "dtm-2025 13136 4 dtm",
        "dtm-2026 13571 4 dtm",
        "gt-masters-2013 2922 4 gt-masters",
        "gt-masters-2014 3375 4 gt-masters",
        "gt-masters-2015 4516 4 gt-masters",
        "gt-masters-2018 7278 4 gt-masters",
        "gt-masters-2020 7767 4 gt-masters",
        "gt-masters-2021 11566 4 gt-masters",
        "gt3 1703 4",
        "gt1 1687 4",
        "gtr2 1704 4",
        "gte 8600 4",
        "gto-classics 1713 4",
        "zonda-r-cup 7110 4",
        "fr2 4597 4",
        "p2 1923 4",
        "dtm-2013 1921 5 dtm",
        "dtm-2014 3086 5 dtm",
        "dtm-2015 4260 5 dtm",
        "dtm-2016 5262 5 dtm",
        "dtm-2020 9205 5 dtm",
        "hypercars 13129 5",
        "mazda-dpi 12003 5",
        "group-c 4121 5",
        "fr-us 5383 5",
        "fr-x90 7214 5",
        "fr-x22 10050 5",
      ]
    `);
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

describe("race length", () => {
  it("proposes the minutes of the series", () => {
    const career = { raceFormat: "normal" as const, raceMinutes: 20 };
    const proposed = (id: string) => proposedMinutesOf(career, id);
    expect(
      [
        "clio-cup",
        "gt4",
        "wtcc-2014",
        "porsche-992-gt3-cup",
        "gt3",
        "dtm-2002",
        "dtm-2024",
        "dtm-2015",
        "group-c",
      ].map(proposed),
    ).toEqual([15, 30, 20, 30, 30, 30, 40, 45, 60]);
  });

  it("rounds a format to 5 minutes, halves up", () => {
    expect(scaledMinutes(15, "short")).toBe(10);
    expect(scaledMinutes(15, "long")).toBe(25);
    expect(scaledMinutes(45, "short")).toBe(25);
  });

  it("keeps the single length of a career without a format", () => {
    expect(proposedMinutesOf({ raceMinutes: 12 }, "group-c")).toBe(12);
    expect(raceMinutesOf({ raceMinutes: 12 }, {})).toBe(12);
    expect(raceMinutesOf({ raceMinutes: 12 }, { raceMinutes: 40 })).toBe(40);
  });
});
