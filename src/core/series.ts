export const ALL_LEVELS = [1, 2, 3, 4, 5] as const;
export type Level = (typeof ALL_LEVELS)[number];

export type LadderSeries = {
  /** Written in the save file: never change it. */
  id: string;
  classId: number;
  level: Level;
  name: string;
  /** In one winter at most one offer comes from each family, renewals aside. */
  family?: string;
  /** Only on a series that differs from its level. */
  minutes?: number;
};

/** Every career race has practice and qualifying: the save does not store their length. */
export const SESSIONS = { practiceMinutes: 30, qualifyingMinutes: 10 } as const;

const rung =
  (level: Level, family?: string) =>
  (
    id: string,
    classId: number,
    name: string,
    minutes?: number,
  ): LadderSeries => ({
    id,
    classId,
    level,
    name,
    family,
    minutes,
  });

export const SERIES: LadderSeries[] = [
  // Level 1
  rung(1)("clio-cup", 14240, "Renault Clio Cup"),
  rung(1)("group-2", 8483, "Group 2"),
  rung(1)("nxt-gen-cup", 13358, "NXT Gen Cup"),
  rung(1)("mazda-mx5-cup", 10977, "Mazda MX-5 Cup"),
  rung(1)("porsche-944-turbo-cup", 11564, "Porsche 944 Turbo Cup"),
  rung(1)("porsche-964-cup", 7287, "Porsche 964 Cup"),
  rung(1)("fr-junior", 253, "FR Junior"),
  rung(1)("crossle-90f", 10899, "Crosslé 90F"),
  // Level 2, family wtcc
  rung(2, "wtcc")("wtcc-2013", 1922, "WTCC 2013"),
  // Level 2, family tcr
  rung(2, "tcr")("wtcr-2018", 7009, "WTCR 2018"),
  rung(2, "tcr")("wtcr-2019", 7844, "WTCR 2019"),
  rung(2, "tcr")("wtcr-2020", 9233, "WTCR 2020"),
  rung(2, "tcr")("wtcr-2021", 10344, "WTCR 2021"),
  rung(2, "tcr")("wtcr-2022", 11317, "WTCR 2022"),
  rung(2, "tcr")("touring-cars-cup", 8660, "Touring Cars Cup"),
  // Level 2, family audi-tt-cup
  rung(2, "audi-tt-cup")("audi-tt-cup-2015", 4680, "Audi Sport TT Cup 2015"),
  rung(2, "audi-tt-cup")("audi-tt-cup-2016", 5726, "Audi Sport TT Cup 2016"),
  // Level 2
  rung(2)("touring-classics", 1712, "Touring Classics"),
  rung(2)("truck-racing", 9989, "Truck Racing", 15),
  rung(2)("bmw-m235i-cup", 6344, "BMW M235i Racing Cup"),
  rung(2)("bmw-m2-cup", 10909, "BMW M2 Cup"),
  rung(2)("alpine-a110-cup", 13397, "Alpine A110 Cup"),
  rung(2)("cayman-gt4-trophy", 6648, "Cayman GT4 Trophy"),
  rung(2)("gt4", 5825, "GT4", 30),
  rung(2)("group-4", 7304, "Group 4"),
  rung(2)("tatuus-f4", 4867, "Tatuus F4 Cup"),
  // Level 3, family wtcc
  rung(3, "wtcc")("wtcc-2014", 3905, "WTCC 2014"),
  rung(3, "wtcc")("wtcc-2015", 4517, "WTCC 2015"),
  rung(3, "wtcc")("wtcc-2016", 6036, "WTCC 2016"),
  rung(3, "wtcc")("wtcc-2017", 6309, "WTCC 2017"),
  // Level 3, family carrera-cup
  rung(3, "carrera-cup")(
    "carrera-cup-de-2019",
    7982,
    "Porsche Carrera Cup Deutschland 2019",
    30,
  ),
  rung(3, "carrera-cup")(
    "carrera-cup-de-2023",
    12015,
    "Porsche Carrera Cup Deutschland 2023",
    30,
  ),
  rung(3, "carrera-cup")(
    "carrera-cup-scandinavia",
    8165,
    "Porsche Carrera Cup Scandinavia",
    30,
  ),
  rung(3, "carrera-cup")(
    "carrera-cup-na-2024",
    12969,
    "Porsche Carrera Cup North America 2024",
    30,
  ),
  rung(3, "carrera-cup")(
    "porsche-991-gt3-cup",
    6345,
    "Porsche 991.2 GT3 Cup",
    30,
  ),
  rung(3, "carrera-cup")(
    "porsche-992-gt3-cup",
    12302,
    "Porsche 992 GT3 Cup",
    30,
  ),
  // Level 3, family historic-dtm
  rung(3, "historic-dtm")("dtm-1992", 3499, "DTM 1992"),
  // Level 3
  rung(3)("super-touring", 1710, "Super Touring"),
  rung(3)("cupra-e-racer", 8682, "CUPRA e-Racer"),
  rung(3)("ktm-x-bow-cup", 5385, "KTM X-Bow RR Cup"),
  rung(3)("audi-tt-rs-cup", 5234, "Audi TT RS Cup"),
  rung(3)("aquila-cr1-cup", 255, "Aquila CR1 Cup"),
  rung(3)("procar", 2378, "Procar"),
  rung(3)("gt2", 8248, "GT2"),
  rung(3)("silhouette", 1717, "Silhouette Series"),
  rung(3)("group-5", 1708, "Group 5"),
  rung(3)("fr3", 5652, "FR3 Cup"),
  // Level 4, family historic-dtm
  rung(4, "historic-dtm")("dtm-1995", 7075, "DTM 1995"),
  rung(4, "historic-dtm")("dtm-2002", 13264, "DTM 2002"),
  // Level 4, family dtm
  rung(4, "dtm")("dtm-2021", 10396, "DTM 2021", 40),
  rung(4, "dtm")("dtm-2023", 12196, "DTM 2023", 40),
  rung(4, "dtm")("dtm-2024", 12770, "DTM 2024", 40),
  rung(4, "dtm")("dtm-2025", 13136, "DTM 2025", 40),
  rung(4, "dtm")("dtm-2026", 13571, "DTM 2026", 40),
  // Level 4, family gt-masters
  rung(4, "gt-masters")("gt-masters-2013", 2922, "ADAC GT Masters 2013", 40),
  rung(4, "gt-masters")("gt-masters-2014", 3375, "ADAC GT Masters 2014", 40),
  rung(4, "gt-masters")("gt-masters-2015", 4516, "ADAC GT Masters 2015", 40),
  rung(4, "gt-masters")("gt-masters-2018", 7278, "ADAC GT Masters 2018", 40),
  rung(4, "gt-masters")("gt-masters-2020", 7767, "ADAC GT Masters 2020", 40),
  rung(4, "gt-masters")("gt-masters-2021", 11566, "ADAC GT Masters 2021", 40),
  // Level 4
  rung(4)("gt3", 1703, "GT3"),
  rung(4)("gt1", 1687, "GT1"),
  rung(4)("gtr2", 1704, "GTR 2"),
  rung(4)("gte", 8600, "GTE"),
  rung(4)("gto-classics", 1713, "GTO Classics"),
  rung(4)("zonda-r-cup", 7110, "Zonda R Cup"),
  rung(4)("fr2", 4597, "FR2 Cup"),
  rung(4)("p2", 1923, "P2", 45),
  // Level 5, family dtm
  rung(5, "dtm")("dtm-2013", 1921, "DTM 2013"),
  rung(5, "dtm")("dtm-2014", 3086, "DTM 2014"),
  rung(5, "dtm")("dtm-2015", 4260, "DTM 2015"),
  rung(5, "dtm")("dtm-2016", 5262, "DTM 2016"),
  rung(5, "dtm")("dtm-2020", 9205, "DTM 2020"),
  // Level 5
  rung(5)("hypercars", 13129, "Hypercars", 50),
  rung(5)("mazda-dpi", 12003, "Mazda DPi"),
  rung(5)("group-c", 4121, "Group C", 60),
  rung(5)("fr-us", 5383, "FR US Cup", 30),
  rung(5)("fr-x90", 7214, "FR X-90 Cup", 30),
  rung(5)("fr-x22", 10050, "FR X-22 Cup", 30),
];

/** The series that start from a standstill, as the real ones do. The others have a rolling start. */
const STANDING_STARTS = new Set([
  ...["clio-cup", "nxt-gen-cup", "fr-junior", "crossle-90f", "tatuus-f4"],
  ...["fr2", "fr3", "fr-us", "fr-x90", "fr-x22"],
  ...["wtcr-2018", "wtcr-2019", "wtcr-2020", "wtcr-2021", "wtcr-2022"],
  ...["touring-cars-cup", "super-touring", "procar"],
  ...["audi-tt-cup-2015", "audi-tt-cup-2016", "audi-tt-rs-cup"],
  ...["bmw-m235i-cup", "bmw-m2-cup", "alpine-a110-cup"],
  ...["carrera-cup-de-2019", "carrera-cup-de-2023", "carrera-cup-scandinavia"],
  ...["porsche-991-gt3-cup", "porsche-992-gt3-cup"],
  ...["dtm-1992", "dtm-1995", "dtm-2002", "dtm-2013", "dtm-2014"],
  ...["dtm-2015", "dtm-2016", "dtm-2020"],
]);

export const hasStandingStart = (id: string): boolean =>
  STANDING_STARTS.has(id);

export const seriesOf = (id: string): LadderSeries => {
  const series = SERIES.find((entry) => entry.id === id);
  if (!series) throw new Error(`Unknown series: ${id}`);
  return series;
};

const LEVEL_MINUTES: Record<Level, number> = {
  1: 15,
  2: 20,
  3: 20,
  4: 30,
  5: 45,
};

export const RACE_FORMATS = ["short", "normal", "long"] as const;
export type RaceFormat = (typeof RACE_FORMATS)[number];

const FORMAT_SHARE: Record<RaceFormat, number> = {
  short: 0.5,
  normal: 1,
  long: 1.5,
};

/** To 5 minutes, halves up. */
export const scaledMinutes = (minutes: number, format: RaceFormat): number =>
  Math.round((minutes * FORMAT_SHARE[format]) / 5) * 5;

export const isRaceMinutes = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1;

/** A career without a format is older than the table: it keeps the length its player chose. */
export const proposedMinutesOf = (
  career: { raceFormat?: RaceFormat; raceMinutes: number },
  seriesId: string,
): number => {
  if (career.raceFormat === undefined) return career.raceMinutes;
  const { level, minutes } = seriesOf(seriesId);
  return scaledMinutes(minutes ?? LEVEL_MINUTES[level], career.raceFormat);
};

export const raceMinutesOf = (
  career: { raceMinutes: number },
  championship: { raceMinutes?: number },
): number => championship.raceMinutes ?? career.raceMinutes;
