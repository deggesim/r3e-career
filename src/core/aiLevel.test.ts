import { describe, expect, it } from "vitest";
import {
  matchingLevel,
  readAiSamples,
  suggestAiLevel,
  type AiSample,
} from "./aiLevel";

// The shape of RaceRoom's file: keys and values are siblings, paired by position
const FILE = `<AiAdaptation ID="/aiadaptation">
  <latestVersion type="uint32">0</latestVersion>
  <aiAdaptationData>
    <!-- Index:0 -->
    <layoutId type="int32">263</layoutId>
    <value>
      <carClassId type="int32">1</carClassId>
      <sampledData><playerBestLapTimes>
        </playerBestLapTimes><aiSkillVsLapTimes>
        </aiSkillVsLapTimes></sampledData>
      <carClassId type="int32">2</carClassId>
      <sampledData>
        <playerBestLapTimes><lapTime type="float32">82.5</lapTime><lapTime type="float32">81</lapTime></playerBestLapTimes>
        <aiSkillVsLapTimes>
          <aiSkill type="uint32">90</aiSkill>
          <aiData><averagedLapTime type="float32">84</averagedLapTime><numberOfSampledRaces type="uint32">2</numberOfSampledRaces></aiData>
          <aiSkill type="uint32">100</aiSkill>
          <aiData><averagedLapTime type="float32">80</averagedLapTime><numberOfSampledRaces type="uint32">1</numberOfSampledRaces></aiData>
        </aiSkillVsLapTimes>
      </sampledData>
    </value>
  </aiAdaptationData>
</AiAdaptation>`;

const sample = (
  layoutId: number,
  classId: number,
  level: number,
): AiSample => ({
  layoutId,
  classId,
  playerTime: 100,
  ai: [
    { level: level - 5, time: 102 },
    { level: level + 5, time: 98 },
  ],
});

describe("readAiSamples", () => {
  it("reads times and levels, also from empty and single elements", () => {
    expect(readAiSamples(FILE)).toEqual([
      { layoutId: 263, classId: 1, playerTime: undefined, ai: [] },
      {
        layoutId: 263,
        classId: 2,
        playerTime: 81,
        ai: [
          { level: 90, time: 84 },
          { level: 100, time: 80 },
        ],
      },
    ]);
  });

  it.each([
    "",
    "not xml",
    "<AiAdaptation></AiAdaptation>",
    "<AiAdaptation><aiAdaptationData></aiAdaptationData></AiAdaptation>",
  ])("has no samples in %j", (xml) => expect(readAiSamples(xml)).toEqual([]));
});

describe("matchingLevel", () => {
  const base = sample(1, 1, 95);

  it("finds the level that laps like the player", () => {
    expect(matchingLevel(base)).toBe(95);
    expect(matchingLevel(readAiSamples(FILE)[1]!)).toBe(98);
  });

  it("stays between 80 and 120", () => {
    expect(matchingLevel({ ...base, playerTime: 50 })).toBe(120);
    expect(matchingLevel({ ...base, playerTime: 200 })).toBe(80);
  });

  it("gives up without a player time, with one level, or when higher levels are slower", () => {
    expect(matchingLevel({ ...base, playerTime: undefined })).toBeUndefined();
    expect(matchingLevel({ ...base, ai: base.ai.slice(1) })).toBeUndefined();
    expect(
      matchingLevel({
        ...base,
        ai: [
          { level: 90, time: 98 },
          { level: 100, time: 102 },
        ],
      }),
    ).toBeUndefined();
  });
});

describe("suggestAiLevel", () => {
  const samples = [
    sample(1, 1, 90),
    sample(2, 1, 95),
    sample(3, 1, 110),
    sample(1, 2, 85),
  ];

  it("prefers the season's layouts, then the class, then anything", () => {
    expect(suggestAiLevel(samples, 1, [2, 3])).toEqual({
      level: 103,
      source: "calendar",
      samples: 2,
    });
    expect(suggestAiLevel(samples, 1, [9])).toEqual({
      level: 95,
      source: "class",
      samples: 3,
    });
    expect(suggestAiLevel(samples, 7, [1])).toEqual({
      level: 93,
      source: "any",
      samples: 4,
    });
    expect(suggestAiLevel([], 1, [1])).toEqual({
      level: 90,
      source: "default",
      samples: 0,
    });
  });
});
