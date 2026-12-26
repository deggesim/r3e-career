import type { Season } from "./career";
import { clamp, START_TRUST, trustChange } from "./rules";
import { classify, computeStandings, type Standing } from "./standings";

export type Debrief = {
  /** Null when not classified. */
  position: number | null;
  trustChange: number;
  /** After this race. */
  trust: number;
};

const reportsOf = (season: Season) =>
  season.rounds.flatMap(({ report }) => (report ? [report] : []));

/** What each finished race meant for the player's team, oldest first. */
export const debriefsOf = (season: Season): Debrief[] => {
  const { contract } = season;
  if (!contract) return [];
  let trust = START_TRUST;
  return reportsOf(season).map((report) => {
    const position =
      classify(report, contract.liveryId).get(contract.liveryId) ?? null;
    const change = trustChange(contract.target, position);
    trust = clamp(trust + change, 0, 100);
    return { position, trustChange: change, trust };
  });
};

export const trustOf = (season: Season): number =>
  debriefsOf(season).at(-1)?.trust ?? START_TRUST;

/** Empty until a contract is accepted. Only the player until the first result. */
export const standingsOf = (season: Season): Standing[] =>
  season.contract
    ? computeStandings(reportsOf(season), season.contract.liveryId)
    : [];

/** Index of the next race, -1 when they are all done. */
export const nextRoundOf = (season: Season): number =>
  season.rounds.findIndex(({ status }) => status !== "done");
