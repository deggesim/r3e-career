import type { CareerFile, Contract, Season } from "./career";
import type { Damage } from "./damage";
import {
  clamp,
  PRIZE_PER_POINT,
  repairCost,
  START_TRUST,
  termsOf,
  trustChange,
} from "./rules";
import {
  classify,
  computeStandings,
  pointsFor,
  type Standing,
} from "./standings";

export type RaceMoney = {
  salary: number;
  prize: number;
  /** Missing when the damage was not read: then nothing is charged. */
  repairs?: { cost: number; paid: number; hits: number };
  net: number;
};

export type Debrief = {
  /** Null when not classified. */
  position: number | null;
  trustChange: number;
  /** After this race. */
  trust: number;
  money: RaceMoney;
};

const moneyOf = (
  contract: Contract,
  position: number | null,
  damage: Damage | undefined,
): RaceMoney => {
  const { salary, repairShare } = termsOf(contract);
  const prize = PRIZE_PER_POINT * pointsFor(position);
  const cost = damage && repairCost(damage);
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

const reportsOf = (season: Season) =>
  season.rounds.flatMap(({ report }) => (report ? [report] : []));

/** What each finished race meant for the player's team, oldest first. */
export const debriefsOf = (season: Season): Debrief[] => {
  const { contract } = season;
  if (!contract) return [];
  let trust = START_TRUST;
  return season.rounds.flatMap(({ report, damage }) => {
    if (!report) return [];
    const position =
      classify(report, contract.liveryId).get(contract.liveryId) ?? null;
    const change = trustChange(contract.target, position);
    trust = clamp(trust + change, 0, 100);
    const money = moneyOf(contract, position, damage);
    return [{ position, trustChange: change, trust, money }];
  });
};

/** What the season has given so far, the price of the seat included. */
export const earningsOf = (season: Season): number =>
  debriefsOf(season).reduce((total, { money }) => total + money.net, 0) -
  (season.contract?.price ?? 0);

/** Today's money. The end of a season moves its earnings into `balance`. */
export const balanceOf = ({ balance, season }: CareerFile): number =>
  season.phase === "finished" ? balance : balance + earningsOf(season);

/** The season that has just finished left a debt, and the player starts again from zero. */
export const wasDebtCleared = ({
  balance,
  season,
  history,
}: CareerFile): boolean =>
  season.phase === "finished" &&
  balance === 0 &&
  (history.at(-1)?.earnings ?? 0) < 0;

export const trustOf = (season: Season): number =>
  debriefsOf(season).at(-1)?.trust ?? START_TRUST;

/** Empty until a contract is accepted. Only the player until the first result. */
export const standingsOf = (season: Season): Standing[] =>
  season.contract
    ? computeStandings(reportsOf(season), season.contract.liveryId)
    : [];

/** The running season, or a finished one. Undefined when its races were not kept. */
export const seasonOf = (
  { season, history }: CareerFile,
  number: number,
): Season | undefined => {
  if (season.number === number) return season;
  const past = history.find((summary) => summary.number === number);
  return (
    past?.rounds && {
      number,
      phase: "finished",
      offers: [],
      contract: past.contract,
      aiLevel: past.aiLevel,
      rounds: past.rounds,
    }
  );
};

/** Index of the next race, -1 when they are all done. */
export const nextRoundOf = (season: Season): number =>
  season.rounds.findIndex(({ status }) => status !== "done");
