import type { Career, Championship, Contract, Round, Year } from "./careerYear";
import type { Damage } from "./damage";
import type { Level } from "./series";
import {
  LEVELS,
  reputationChangeOf,
  reputationGain,
  sponsorAmountOf,
  termsOf,
  WITHDRAWAL_COST,
  type SponsorGoal,
} from "./ladder";
import {
  clamp,
  MAX_CLEAN_HITS,
  PODIUM_PLACE,
  PRIZE_PER_POINT,
  repairCost,
  START_TRUST,
  trustChange,
} from "./rules";
import {
  classify,
  computeStandings,
  pointsFor,
  type Standing,
} from "./standings";

type RaceMoney = {
  salary: number;
  prize: number;
  /** Missing when the damage was not read: then nothing is charged. */
  repairs?: { cost: number; paid: number; hits: number };
  net: number;
};

type Debrief = {
  /** Null when not classified. */
  position: number | null;
  trustChange: number;
  /** After this race. */
  trust: number;
  money: RaceMoney;
};

export const prizeOf = (level: Level, position: number | null): number =>
  PRIZE_PER_POINT * pointsFor(position) * LEVELS[level].money;

const moneyOf = (
  contract: Contract,
  position: number | null,
  damage: Damage | undefined,
): RaceMoney => {
  const { salary, repairShare } = termsOf(contract);
  const { money } = LEVELS[contract.level];
  const prize = prizeOf(contract.level, position);
  const cost = damage && Math.round(repairCost(damage) * money);
  const paid = Math.round((cost ?? 0) * repairShare);
  return {
    salary,
    prize,
    repairs:
      damage && cost !== undefined
        ? { cost, paid, hits: damage.hits }
        : undefined,
    net: salary + prize - paid,
  };
};

/** What each finished race meant for the player's team. Item `i` is round `i`: they are raced in order. */
export const debriefsOf = ({ contract, rounds }: Championship): Debrief[] => {
  let trust = START_TRUST;
  return rounds.flatMap(({ report, damage }) => {
    if (!report) return [];
    const position =
      classify(report, contract.liveryId).get(contract.liveryId) ?? null;
    const change = trustChange(contract.target, position);
    trust = clamp(trust + change, 0, 100);
    const money = moneyOf(contract, position, damage);
    return [{ position, trustChange: change, trust, money }];
  });
};

/** What the championship has given so far, the price of the seat, the bonus and the sponsor included. */
export const earningsOf = (championship: Championship): number => {
  const sponsor = sponsorStatusOf(championship);
  return (
    debriefsOf(championship).reduce(
      (total, { money }) => total + money.net,
      0,
    ) -
    (championship.contract.price ?? 0) +
    targetBonusOf(championship) +
    (sponsor ? sponsor.amount + sponsor.settlement : 0)
  );
};

/** False until the first race is done: no standings, no average place. */
export const hasResult = ({ rounds }: Championship): boolean =>
  rounds.some(({ report }) => report);

export const trustOf = (championship: Championship): number =>
  debriefsOf(championship).at(-1)?.trust ?? START_TRUST;

/** Only the player until the first result. */
export const standingsOf = ({ contract, rounds }: Championship): Standing[] =>
  computeStandings(
    rounds.flatMap(({ report }) => (report ? [report] : [])),
    contract.liveryId,
  );

export const finalPositionOf = (championship: Championship): number =>
  standingsOf(championship).findIndex(
    ({ liveryId }) => liveryId === championship.contract.liveryId,
  ) + 1;

/**
 * Of the raced rounds, not rounded: a race not classified counts as the last place. It judges the
 * season, because among rivals of equal pace the final position punishes a midfield driver.
 */
export const averagePlaceOf = (championship: Championship): number => {
  const { contract, grid } = championship;
  const places = debriefsOf(championship).map(
    ({ position }) => position ?? grid.length,
  );
  return places.length === 0
    ? contract.target
    : places.reduce((total, place) => total + place, 0) / places.length;
};

export const isTargetMet = (championship: Championship): boolean =>
  averagePlaceOf(championship) <= championship.contract.target;

/** No round left to race. A withdrawn championship keeps only the raced ones. */
export const isClosed = ({ rounds }: Championship): boolean =>
  rounds.every(({ status }) => status === "done");

/** Paid by the team after the last race. Zero until then, and when it is not earned. */
export const targetBonusOf = (championship: Championship): number =>
  isClosed(championship) && !championship.withdrawn && isTargetMet(championship)
    ? (championship.contract.targetBonus ?? 0)
    : 0;

type SponsorStatus = {
  goal: SponsorGoal;
  /** The advance. */
  amount: number;
  hits: number;
  /** Races not classified. */
  unclassified: number;
  outcome: "running" | "met" | "missed";
  /** Paid at the end, after the advance: negative when missed. */
  settlement: number;
};

/** Undefined without a sponsor. */
export const sponsorStatusOf = (
  championship: Championship,
): SponsorStatus | undefined => {
  const { sponsor: goal, contract, withdrawn } = championship;
  if (!goal) return undefined;
  const debriefs = debriefsOf(championship);
  // Damage not read counts as no hits: the app must not charge for its own failure
  const hits = debriefs.reduce(
    (total, { money }) => total + (money.repairs?.hits ?? 0),
    0,
  );
  const unclassified = debriefs.filter(
    ({ position }) => position === null,
  ).length;
  const amount = sponsorAmountOf(contract, goal);
  const status = { goal, amount, hits, unclassified };
  if (!isClosed(championship))
    return { ...status, outcome: "running", settlement: 0 };
  const isMet = {
    reliability: unclassified === 0,
    clean: hits <= MAX_CLEAN_HITS,
    results: isTargetMet(championship),
    podium: finalPositionOf(championship) <= PODIUM_PLACE,
  }[goal];
  return isMet && !withdrawn
    ? { ...status, outcome: "met", settlement: amount }
    : { ...status, outcome: "missed", settlement: -2 * amount };
};

/** A whole number, before the average of the year. */
export const reputationGainOf = (
  championship: Championship,
  reputation: number,
): number => {
  if (championship.withdrawn) return -WITHDRAWAL_COST;
  const { level, target } = championship.contract;
  const change = reputationChangeOf(
    target,
    averagePlaceOf(championship),
    isClosed(championship) && finalPositionOf(championship) === 1,
  );
  return reputationGain(level, change, reputation);
};

/**
 * Even the easiest target was out of reach. A missed harder one says nothing: the next
 * offers come from weaker teams.
 */
export const isAiTooStrong = (championship: Championship): boolean =>
  !championship.withdrawn &&
  isClosed(championship) &&
  championship.contract.band === "weak" &&
  !isTargetMet(championship);

/** Not a part of the earnings: a loan says nothing about the championship. */
const instalmentsOf = ({ rounds }: Championship): number =>
  rounds.reduce((total, { instalment }) => total + (instalment ?? 0), 0);

/** Today's money. The end of a year moves its earnings into `balance`. */
export const balanceOf = ({ balance, year }: Career): number =>
  year.phase === "finished"
    ? balance
    : year.championships.reduce(
        (total, championship) =>
          total + earningsOf(championship) - instalmentsOf(championship),
        balance,
      );

export type RaceOfYear = {
  championship: Championship;
  index: number;
  round: Round;
};

/** By date. */
export const racesOf = (championships: Championship[]): RaceOfYear[] =>
  championships
    .flatMap((championship) =>
      championship.rounds.map((round, index) => ({
        championship,
        index,
        round,
      })),
    )
    .sort((a, b) => a.round.date.localeCompare(b.round.date));

/** The earliest race not done, in any of these championships. */
export const nextRaceOf = ({
  championships,
}: Pick<Year, "championships">): RaceOfYear | undefined =>
  racesOf(championships).find(({ round }) => round.status !== "done");

/** The last race done, in any championship. */
export const lastRaceOf = ({ championships }: Year): RaceOfYear | undefined =>
  racesOf(championships)
    .filter(({ round }) => round.status === "done")
    .at(-1);

/** The running year, or a past one. */
export const yearOf = (
  { year, history }: Career,
  number: number,
): Year | undefined =>
  [...history, year].find((each) => each.number === number);
