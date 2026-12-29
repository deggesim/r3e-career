import { expect, it } from "vitest";
import {
  applyCareerEvent,
  signingProblem,
  startCareer,
} from "../src/core/careerEngine";
import type {
  Career,
  CareerEvent,
  Championship,
  Offer,
} from "../src/core/careerYear";
import { readCareerCatalog, type CareerCatalog } from "../src/core/catalog";
import { bankStatusOf, covers, payoffOf } from "../src/core/bank";
import { balanceOf, nextRaceOf } from "../src/core/championship";
import { PARTS, type Damage } from "../src/core/damage";
import { raceResult } from "../src/core/fixtures";
import { isOpen, type Band } from "../src/core/ladder";
import type { RaceReport } from "../src/core/raceReport";
import { createRng, shuffle, type Rng } from "../src/core/random";
import { LOANS } from "../src/core/rules";
import { ALL_LEVELS, SERIES, type Level } from "../src/core/series";
import { findGame, findSteamFolders } from "../src/main/gameFiles";

const CAREERS = 500;
const YEARS = 10;
/** The year of a level that never opens. */
const NEVER = YEARS + 1;

/** Of all races, left after one lap. */
const LEFT = 0.06;
/** Average for each race. */
const HITS = 0.6;
/** Before the strength of the hit. */
const HIT = {
  engine: 0.28,
  transmission: 0.04,
  aerodynamics: 1,
  suspension: 0,
};

/**
 * EQUAL rivals are shuffled in each race. MIXED ones have a hidden strength for the whole
 * championship. Measured between two real races: a correlation of 0 to 0.15 in one-make series,
 * 0.3 to 0.5 with several makes.
 */
type Rivals = "EQUAL" | "MIXED";
/** Of the race, against a strength that spreads by 1. It gives a correlation of about 0.4. */
const RACE_NOISE = 1.15;

/** What the installed game has for the ladder. */
export const readInstalledCatalog = async (): Promise<CareerCatalog> => {
  const { game, searched } = await findGame(
    await findSteamFolders(),
    process.env.RACEROOM_FOLDER,
  );
  if (!game) throw new Error(`RaceRoom not found in ${searched.join(", ")}`);
  const catalog = readCareerCatalog(game.dataText, SERIES);
  if (!catalog) throw new Error("r3e-data.json is not readable");
  return catalog;
};

/** Hits follow a Poisson distribution. */
const drawDamage = (rng: Rng): Damage => {
  const damage: Damage = {
    parts: { engine: 0, transmission: 0, aerodynamics: 0, suspension: 0 },
    hits: 0,
  };
  for (let left = rng(); left > Math.exp(-HITS); left *= rng()) {
    const strength = 0.3 + rng();
    for (const part of PARTS) damage.parts[part] += HIT[part] * strength;
    damage.hits++;
  }
  return damage;
};

/** From a normal distribution with a spread of 1. */
const drawNormal = (rng: Rng): number =>
  Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** By livery id, for one championship. */
type Strengths = Map<number, number>;

const drawStrengths = (grid: number[], rng: Rng): Strengths =>
  new Map(grid.map((id) => [id, drawNormal(rng)]));

/** The rivals without a strength are all equal. */
const orderOf = (
  liveryIds: number[],
  strengths: Strengths | undefined,
  rng: Rng,
): number[] =>
  strengths
    ? liveryIds
        .map((id) => ({
          id,
          pace: strengths.get(id)! + RACE_NOISE * drawNormal(rng),
        }))
        .sort((a, b) => a.pace - b.pace)
        .map(({ id }) => id)
    : shuffle(liveryIds, rng);

/** Spearman's correlation between two orders of the same cars. */
const correlationOf = (first: number[], second: number[]): number => {
  const cars = first.length;
  const squares = first.reduce(
    (total, id, place) => total + (place - second.indexOf(id)) ** 2,
    0,
  );
  return 1 - (6 * squares) / (cars * (cars ** 2 - 1));
};

/** Of the MIXED rivals: the mean between two races of 500 grids of 24. */
export const meanCorrelation = (): number => {
  const rng = createRng("correlation");
  const grid = Array.from({ length: 24 }, (_, id) => id);
  const pairs = Array.from({ length: 500 }, () => {
    const strengths = drawStrengths(grid, rng);
    return correlationOf(
      orderOf(grid, strengths, rng),
      orderOf(grid, strengths, rng),
    );
  });
  return pairs.reduce((total, each) => total + each, 0) / pairs.length;
};

/**
 * The player finishes around the same place at every level, because they raise the AI level
 * instead. `usualPlace` is on a grid of 24 cars.
 */
const drawResult = (
  { grid, contract }: Championship,
  usualPlace: number,
  strengths: Strengths | undefined,
  rng: Rng,
): RaceReport => {
  const { liveryId } = contract;
  const order = orderOf(
    grid.filter((id) => id !== liveryId),
    strengths,
    rng,
  );
  if (rng() < LEFT)
    return raceResult([...order, liveryId], liveryId, {
      [liveryId]: { laps: 1, raceTimeMs: undefined },
    });
  const place =
    Math.round((usualPlace * grid.length) / 24) + Math.floor(rng() * 9) - 4;
  order.splice(Math.min(grid.length, Math.max(1, place)) - 1, 0, liveryId);
  return raceResult(order, liveryId);
};

const BAND_ORDER: Record<Band, number> = { weak: 0, middle: 1, strong: 2 };

const seatsIn = (offers: Offer[]) =>
  offers.map(({ seriesId, contract }) => ({
    seriesId,
    liveryId: contract.liveryId,
  }));

const freeIn = (offers: Offer[]) =>
  offers.filter(({ contract }) => contract.price === undefined);

/** Kept for the repairs of the year when buying a seat. */
const RESERVE = 10_000;

/**
 * Highest level first, then the best band, which stands in for the team's prestige. It pays for a
 * seat whenever the balance allows it.
 */
const chooseSeats = (
  career: Career,
  most: number,
  catalog: CareerCatalog,
): Offer[] => {
  const chosen: Offer[] = [];
  const canPay = (offers: Offer[]) => {
    const total = offers.reduce(
      (sum, { contract }) => sum + (contract.price ?? 0),
      0,
    );
    return total + RESERVE <= career.balance;
  };
  const wanted = career.year.offers.toSorted(
    ({ contract: a }, { contract: b }) =>
      b.level - a.level || BAND_ORDER[b.band] - BAND_ORDER[a.band],
  );
  for (const offer of wanted)
    if (
      chosen.length < most &&
      (offer.contract.price === undefined || canPay([...chosen, offer])) &&
      !signingProblem(career, seatsIn([...chosen, offer]), catalog)
    )
      chosen.push(offer);
  return chosen;
};

type YearSummary = {
  /** All the offers of the winter before it, and those without a price. */
  offers: number;
  freeOffers: number;
  signed: number;
  /** The highest level raced. */
  level: Level;
  /** Both at the end of the year. */
  reputation: number;
  balance: number;
  hasLoan: boolean;
  /** The last year, not raced to the end. */
  isBankrupt: boolean;
};

const playCareer = (
  usualPlace: number,
  most: number,
  rivals: Rivals,
  number: number,
  catalog: CareerCatalog,
): YearSummary[] => {
  const seed = `simulation ${usualPlace} ${most} ${number}`;
  const rng = createRng(seed);
  let career = startCareer(
    {
      createdAt: "2027-01-01T00:00:00.000Z",
      seed,
      driverName: "Ada Berg",
      ownedCarIds: [
        ...new Set(
          catalog.series.flatMap(({ seats }) =>
            seats.map(({ carId }) => carId),
          ),
        ),
      ],
      ownedTrackIds: catalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    catalog,
  );
  const step = (event: CareerEvent) => {
    career = applyCareerEvent(career, event, catalog);
  };

  const years: YearSummary[] = [];
  while (years.length < YEARS) {
    const { offers } = career.year;
    const seats = chooseSeats(career, most, catalog);
    // The highest level has the sponsor
    step({
      type: "contracts-signed",
      seats: seatsIn(seats).map((seat, i) =>
        i === 0 ? { ...seat, sponsor: "results" } : seat,
      ),
    });
    for (const { seriesId } of seats)
      step({ type: "ai-level-set", seriesId, level: 95 });
    const strengths = new Map(
      rivals === "MIXED"
        ? seats.map(({ seriesId, grid }) => [
            seriesId,
            drawStrengths(grid, rng),
          ])
        : [],
    );
    /**
     * The middle loan, or the large one when it is not enough, paid off when the money for the
     * repairs is left. False when the career is over.
     */
    const goesOn = (): boolean => {
      if (bankStatusOf(career) === "loan-needed")
        step({
          type: "loan-taken",
          amount: LOANS.slice(1).find((loan) =>
            covers(loan, balanceOf(career)),
          )!.amount,
        });
      if (career.loan && balanceOf(career) >= payoffOf(career.loan) + RESERVE)
        step({ type: "loan-repaid" });
      return bankStatusOf(career) === undefined;
    };
    for (
      let next = nextRaceOf(career.year);
      next && goesOn();
      next = nextRaceOf(career.year)
    ) {
      const { championship, index: round } = next;
      const { seriesId } = championship;
      step({ type: "race-launched", seriesId, round, atMs: 1 });
      step({
        type: "result-accepted",
        seriesId,
        round,
        report: drawResult(
          championship,
          usualPlace,
          strengths.get(seriesId),
          rng,
        ),
        damage: drawDamage(rng),
      });
    }
    const isBankrupt = !goesOn();
    years.push({
      offers: offers.length,
      freeOffers: freeIn(offers).length,
      signed: seats.length,
      level: Math.max(...seats.map(({ contract }) => contract.level)) as Level,
      reputation: career.reputation,
      balance: career.balance,
      hasLoan: career.loan !== undefined,
      isBankrupt,
    });
    if (isBankrupt) break;
    step({ type: "next-year-started" });
  }
  return years;
};

const median = (values: number[]): number =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!;

/** NaN when there is nothing to count. */
const shareOf = <T>(items: T[], test: (item: T) => boolean): number =>
  items.filter(test).length / items.length;

const percent = (share: number): string =>
  Number.isNaN(share) ? "-" : `${(share * 100).toFixed(1)}%`;

const topLevel = ({ reputation }: YearSummary): Level =>
  ALL_LEVELS.findLast((level) => isOpen(level, reputation))!;

/** How many times a level that was open at the end of a year is closed at the end of the next. */
const closingsIn = (years: YearSummary[]): number =>
  years.filter((year, i) => i > 0 && topLevel(year) < topLevel(years[i - 1]!))
    .length;

const summarize = (careers: YearSummary[][]) => {
  const all = careers.flat();
  const last = careers.map((years) => years.at(-1)!);
  /** Of the careers not over before that year. */
  const medians = (valueOf: (year: YearSummary) => number) =>
    Array.from({ length: YEARS }, (_, i) => {
      const values = careers.flatMap((years) =>
        years[i] ? [valueOf(years[i])] : [],
      );
      return values.length > 0 ? median(values) : "-";
    });
  const levels = ALL_LEVELS.map((level) => {
    const opened = careers.map((years) => {
      const index = years.findIndex(({ reputation }) =>
        isOpen(level, reputation),
      );
      return index < 0 ? NEVER : index + 1;
    });
    const raced = all.filter((year) => year.level === level);
    return {
      level,
      openYear: median(opened),
      opened: shareOf(opened, (year) => year < NEVER),
      racedYears: raced.length,
      loans: shareOf(raced, ({ hasLoan }) => hasLoan),
      endsHere: shareOf(last, (year) => topLevel(year) === level),
    };
  });
  return {
    levels,
    finalLevel: median(last.map(topLevel)),
    fewestOffers: Math.min(...all.map(({ offers }) => offers)),
    fewestFreeOffers: Math.min(...all.map(({ freeOffers }) => freeOffers)),
    medianOffers: median(all.map(({ offers }) => offers)),
    medianFreeOffers: median(all.map(({ freeOffers }) => freeOffers)),
    oneFreeOffer: shareOf(all, ({ freeOffers }) => freeOffers === 1),
    signed: all.reduce((total, { signed }) => total + signed, 0) / all.length,
    loans: shareOf(all, ({ hasLoan }) => hasLoan),
    /** By the end of the 1st, 3rd, 5th and last year. */
    bankrupt: [1, 3, 5, YEARS].map((year) =>
      shareOf(
        careers,
        (years) => years.length <= year && years.at(-1)!.isBankrupt,
      ),
    ),
    finalBalance: median(last.map(({ balance }) => balance)),
    closings:
      careers.reduce((total, years) => total + closingsIn(years), 0) /
      careers.length,
    reputations: medians(({ reputation }) => reputation),
    balances: medians(({ balance }) => balance),
  };
};

type Summary = ReturnType<typeof summarize>;

const tableOf = (title: string, summary: Summary): string =>
  [
    `\n${title}`,
    "level  opens in year  careers that open it  years raced  loan open  top level at the end",
    ...summary.levels.map((each) =>
      [
        String(each.level).padEnd(5),
        (each.openYear === NEVER ? "never" : String(each.openYear)).padStart(
          13,
        ),
        percent(each.opened).padStart(20),
        String(each.racedYears).padStart(11),
        percent(each.loans).padStart(9),
        percent(each.endsHere).padStart(20),
      ].join("  "),
    ),
    `offers a winter: at least ${summary.fewestOffers}, median ${summary.medianOffers}; ` +
      `without a price: at least ${summary.fewestFreeOffers}, median ${summary.medianFreeOffers}, ` +
      `only one in ${percent(summary.oneFreeOffer)}`,
    `championships a year ${summary.signed.toFixed(2)}, years with a loan open ${percent(summary.loans)}, ` +
      `times a level closes again ${summary.closings.toFixed(2)} a career`,
    `bankrupt within 1, 3, 5 and ${YEARS} years: ${summary.bankrupt.map(percent).join(" ")}`,
    `reputation by year: ${summary.reputations.join(" ")}`,
    `balance by year: ${summary.balances.join(" ")}`,
  ].join("\n");

/** By usual place: "To check by simulation" of the spec. */
const WISHES = {
  3: ({ levels }: Summary) => {
    const { openYear } = levels[4]!;
    expect(openYear, "year level 5 opens").toBeGreaterThanOrEqual(5);
    expect(openYear, "year level 5 opens").toBeLessThanOrEqual(8);
  },
  // Nothing wished: its rows are there to be read
  6: () => {},
  // More than half end bankrupt, so the median one does not see level 3: accepted by the owner
  10: ({ levels }: Summary) =>
    expect(levels[1]!.openYear, "year level 2 opens").toBeLessThan(NEVER),
  16: ({ finalLevel }: Summary) =>
    expect(finalLevel, "level at the end").toBeLessThanOrEqual(2),
} satisfies Record<number, (summary: Summary) => void>;

/** The most that can end bankrupt in all the years. The driver who is usually 16th always does. */
const MOST_BANKRUPT = { 3: 0.05, 6: 0.1, 10: 0.75, 16: 1 };

/** One row for each file: Vitest runs files in parallel, not the tests of one file. */
export const simulateRow = (
  usualPlace: keyof typeof WISHES,
  championships: number,
  rivals: Rivals,
): void => {
  const title = `usual place ${usualPlace}, up to ${championships} championships a year, ${rivals} rivals`;
  it(title, { timeout: 600_000 }, async () => {
    const catalog = await readInstalledCatalog();
    const summary = summarize(
      Array.from({ length: CAREERS }, (_, number) =>
        playCareer(usualPlace, championships, rivals, number, catalog),
      ),
    );
    console.log(tableOf(title, summary));

    expect(summary.fewestFreeOffers).toBeGreaterThan(0);
    WISHES[usualPlace](summary);
    expect(summary.bankrupt.at(-1), "bankrupt").toBeLessThanOrEqual(
      MOST_BANKRUPT[usualPlace],
    );
    if (usualPlace === 3 && championships === 1)
      expect(summary.finalBalance, "balance after 10 years").toBeLessThan(
        200_000,
      );
  });
};
