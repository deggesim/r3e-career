import { XMLParser } from "fast-xml-parser";
import type { RaceReport } from "./raceReport";
import { AI_LEVEL, clamp } from "./rules";
import { isClassified, playerOf } from "./standings";

/** What RaceRoom learned about one class on one layout. Times in seconds. */
export type AiSample = {
  layoutId: number;
  classId: number;
  /** The player's best lap. */
  playerTime?: number;
  ai: { level: number; time: number }[];
};

export type AiLevelSuggestion = {
  level: number;
  /** Where the number comes from, best first. */
  source: "calendar" | "class" | "any" | "default";
  samples: number;
};

/** An empty element is read as "", so everything below a list may be missing. */
type AiAdaptation = {
  AiAdaptation?: {
    aiAdaptationData?: {
      layoutId?: number[];
      value?: {
        carClassId?: number[];
        sampledData?: {
          playerBestLapTimes?: { lapTime?: number[] };
          aiSkillVsLapTimes?: {
            aiSkill?: number[];
            aiData?: { averagedLapTime?: number }[];
          };
        }[];
      }[];
    };
  };
};

const LISTS = [
  "layoutId",
  "value",
  "carClassId",
  "sampledData",
  "lapTime",
  "aiSkill",
  "aiData",
];
const parser = new XMLParser({ isArray: (tagName) => LISTS.includes(tagName) });

/** Reads aiadaptation.xml. The file pairs keys and values by position. */
export const readAiSamples = (xml: string): AiSample[] => {
  let data: AiAdaptation;
  try {
    data = parser.parse(xml) as AiAdaptation;
  } catch {
    return [];
  }
  const { layoutId: layouts = [], value: values = [] } =
    data.AiAdaptation?.aiAdaptationData ?? {};
  return layouts.flatMap((layoutId, i) =>
    (values[i]?.carClassId ?? []).map((classId, j) => {
      const sample = values[i]?.sampledData?.[j];
      const { aiSkill = [], aiData = [] } = sample?.aiSkillVsLapTimes ?? {};
      const playerTimes = sample?.playerBestLapTimes?.lapTime ?? [];
      return {
        layoutId,
        classId,
        playerTime:
          playerTimes.length > 0 ? Math.min(...playerTimes) : undefined,
        ai: aiSkill.flatMap((level, k) => {
          const time = aiData[k]?.averagedLapTime;
          return time ? [{ level, time }] : [];
        }),
      };
    }),
  );
};

/** Two close levels say more about the driver than about the level. */
const MIN_LEVEL_RANGE = 2;

/**
 * How much faster the AI laps with one more level, as a part of the lap time.
 * shortcut: measured with one car on two tracks, and nearer 0.006 below level 95 and 0.003 above;
 * measure other classes if the suggestions are far off.
 */
const TYPICAL_GAIN = 0.0047;

/** The AI level that laps like the player, from a straight line through the AI's times or the typical gain. */
export const matchingLevel = ({
  playerTime,
  ai,
}: AiSample): number | undefined => {
  const levels = ai.map(({ level }) => level);
  if (!playerTime || ai.length === 0) return undefined;

  const mean = (values: number[]) =>
    values.reduce((total, value) => total + value, 0) / values.length;
  const meanLevel = mean(levels);
  const meanTime = mean(ai.map(({ time }) => time));
  const covariance = mean(
    ai.map(({ level, time }) => (level - meanLevel) * (time - meanTime)),
  );
  const variance = mean(levels.map((level) => (level - meanLevel) ** 2));
  const secondsPerLevel =
    Math.max(...levels) - Math.min(...levels) < MIN_LEVEL_RANGE
      ? -TYPICAL_GAIN * meanTime
      : covariance / variance;
  // A higher level must be faster, or the samples are noise
  if (secondsPerLevel >= 0) return undefined;
  return clamp(
    Math.round(meanLevel + (playerTime - meanTime) / secondsPerLevel),
    AI_LEVEL.min,
    AI_LEVEL.max,
  );
};

const median = (values: number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return (sorted[Math.floor(middle)]! + sorted[Math.ceil(middle)]!) / 2;
};

/** Looks at the championship's layouts first, then at the class, then at anything the player drove. */
export const suggestAiLevel = (
  samples: AiSample[],
  classId: number,
  calendar: number[],
): AiLevelSuggestion => {
  const known = samples.flatMap((sample) => {
    const level = matchingLevel(sample);
    return level === undefined ? [] : [{ ...sample, level }];
  });
  const sameClass = known.filter((sample) => sample.classId === classId);
  const sources = [
    [
      "calendar",
      sameClass.filter((sample) => calendar.includes(sample.layoutId)),
    ],
    ["class", sameClass],
    ["any", known],
  ] as const;
  for (const [source, found] of sources) {
    if (found.length > 0) {
      return {
        level: Math.round(median(found.map(({ level }) => level))),
        source,
        samples: found.length,
      };
    }
  }
  return { level: AI_LEVEL.default, source: "default", samples: 0 };
};

/** A smaller correction is within what one lap can tell. */
const MIN_ADVICE = 2;

/** The level that fits the best lap of a finished race, when it is far from the one it was run at. */
export const adviseAiLevel = (
  report: RaceReport,
  playerLiveryId: number,
  racedLevel: number,
): number | undefined => {
  const player = playerOf(report, playerLiveryId);
  const aiLaps = report.entries.flatMap((entry) =>
    entry !== player && entry.bestLapMs ? [entry.bestLapMs] : [],
  );
  // A player who left early has only the first, slow laps
  if (!player?.bestLapMs || !isClassified(report, player, playerLiveryId))
    return undefined;
  if (aiLaps.length === 0) return undefined;

  const typical = median(aiLaps);
  const advice = clamp(
    racedLevel +
      Math.round((typical - player.bestLapMs) / (TYPICAL_GAIN * typical)),
    AI_LEVEL.min,
    AI_LEVEL.max,
  );
  return Math.abs(advice - racedLevel) >= MIN_ADVICE ? advice : undefined;
};
