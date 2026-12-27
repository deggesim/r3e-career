import { drawCalendar } from "./calendar";
import type {
  CareerEvent,
  CareerFile,
  CareerMessage,
  Round,
  Season,
  SeasonSummary,
} from "./career";
import type { Damage } from "./damage";
import type { GameCatalog } from "./gameData";
import { seatPlayer } from "./matchResult";
import { addNewTeams, drawOffers, drawPrestige } from "./offers";
import type { RaceReport } from "./raceReport";
import { createRng } from "./random";
import {
  AI_LEVEL,
  AI_LEVEL_LOCK,
  clamp,
  isFalseStart,
  RENEWAL_TRUST,
  reputationChange,
  START_BALANCE,
  START_REPUTATION,
  START_TRUST,
} from "./rules";
import {
  balanceOf,
  debriefsOf,
  earningsOf,
  nextRoundOf,
  standingsOf,
  trustOf,
} from "./season";

export type NewCareer = Pick<
  CareerFile,
  | "createdAt"
  | "seed"
  | "driverName"
  | "seriesId"
  | "ownedTrackIds"
  | "raceMinutes"
>;

/** Shows a mistake in the caller: the interface never offers an illegal step. */
const refuse = (reason: string): never => {
  throw new Error(`Illegal career event: ${reason}.`);
};

const drawSeason = (
  career: Omit<CareerFile, "season">,
  catalog: GameCatalog,
): Season => {
  const last = career.history.at(-1);
  const number = (last?.number ?? 0) + 1;
  const rngFor = (purpose: string) =>
    createRng(`${career.seed}:${purpose}:${number}`);
  const calendar = drawCalendar(
    catalog.tracks,
    career.ownedTrackIds,
    rngFor("calendar"),
  );
  return {
    number,
    phase: "offers",
    offers: drawOffers(
      {
        seats: catalog.seats,
        prestige: career.teamPrestige,
        reputation: career.reputation,
        last,
      },
      rngFor("offers"),
    ),
    rounds: calendar.map((layoutId) => ({
      layoutId,
      status: "scheduled",
      attempts: 0,
    })),
  };
};

const message = (
  season: number,
  kind: CareerMessage["kind"],
  params: CareerMessage["params"],
  round?: number,
): CareerMessage => ({
  id: `${season}-${round ?? "end"}-${kind}`,
  season,
  round,
  kind,
  params,
  read: false,
});

/** Throws when the player does not own enough layouts: see `missingLayouts`. */
export const createCareer = (
  options: NewCareer,
  catalog: GameCatalog,
): CareerFile => {
  const career: Omit<CareerFile, "season"> = {
    schemaVersion: 2,
    ...options,
    reputation: START_REPUTATION,
    balance: START_BALANCE,
    teamPrestige: drawPrestige(catalog.seats, options.seed),
    history: [],
    messages: [],
  };
  return { ...career, season: drawSeason(career, catalog) };
};

const withRound = (
  season: Season,
  index: number,
  changes: Partial<Round>,
): Season => ({
  ...season,
  rounds: season.rounds.map((round, i) =>
    i === index ? { ...round, ...changes } : round,
  ),
});

/** Closes the season: the result against the target moves the player's reputation. */
const finishSeason = (career: CareerFile): CareerFile => {
  const { season } = career;
  const { contract, aiLevel } = season;
  if (!contract || aiLevel === undefined)
    return refuse("the season never started");

  const finalPosition =
    standingsOf(season).findIndex(
      ({ liveryId }) => liveryId === contract.liveryId,
    ) + 1;
  const change = reputationChange(contract.target, finalPosition);
  const reputation = clamp(career.reputation + change, 0, 100);
  const summary: SeasonSummary = {
    number: season.number,
    contract,
    aiLevel,
    finalPosition,
    trust: trustOf(season),
    reputationAfter: reputation,
    earnings: earningsOf(season),
  };
  return {
    ...career,
    reputation,
    // Without this, a driver who crashes often in a weak team would never leave the debt
    balance: Math.max(0, balanceOf(career)),
    season: { ...season, phase: "finished" },
    history: [...career.history, summary],
    messages: [
      ...career.messages,
      message(season.number, "season-summary", {
        finalPosition,
        target: contract.target,
        reputationChange: reputation - career.reputation,
      }),
    ],
  };
};

const acceptResult = (
  career: CareerFile,
  index: number,
  report: RaceReport,
  damage: Damage | undefined,
): CareerFile => {
  const { contract } = career.season;
  if (!contract) return refuse("there is no contract");
  const seated = seatPlayer(report, contract.liveryId);
  if (isFalseStart(seated, contract.liveryId)) {
    return {
      ...career,
      season: withRound(career.season, index, {
        status: "scheduled",
        launchedAtMs: undefined,
      }),
    };
  }

  const season = withRound(career.season, index, {
    status: "done",
    launchedAtMs: undefined,
    report: seated,
    damage,
  });
  const debriefs = debriefsOf(season);
  const { position, trustChange, trust } = debriefs[index]!;
  const trustBefore = debriefs[index - 1]?.trust ?? START_TRUST;
  const { target } = contract;

  const messages = [
    ...career.messages,
    message(
      season.number,
      "race-comment",
      // No position means not classified
      {
        ...(position === null ? {} : { position }),
        target,
        trustChange,
        trust,
      },
      index,
    ),
  ];
  if (trustBefore >= RENEWAL_TRUST && trust < RENEWAL_TRUST) {
    messages.push(message(season.number, "trust-low", { trust }, index));
  }
  const updated = { ...career, season, messages };
  return nextRoundOf(season) === -1 ? finishSeason(updated) : updated;
};

/** The only way to change a career. Returns a new one, or throws if the event is not allowed now. */
export const applyEvent = (
  career: CareerFile,
  event: CareerEvent,
  catalog: GameCatalog,
): CareerFile => {
  const { season } = career;

  /** Races are run in order, one at a time. */
  const requireNext = (index: number, status: Round["status"]): Round => {
    const round = season.rounds[index];
    if (season.phase !== "racing" || !round || index !== nextRoundOf(season))
      return refuse(`round ${index} is not next`);
    return round.status === status
      ? round
      : refuse(`round ${index} is ${round.status}`);
  };

  switch (event.type) {
    case "contract-accepted": {
      const contract = season.offers.find(
        (offer) => offer.liveryId === event.liveryId,
      );
      if (season.phase !== "offers" || !contract)
        return refuse("this contract is not on offer");
      if (contract.price !== undefined && contract.price > balanceOf(career))
        return refuse("the driver cannot pay this seat");
      return { ...career, season: { ...season, phase: "racing", contract } };
    }
    case "ai-level-set": {
      const results = season.rounds.filter(
        (round) => round.status === "done",
      ).length;
      if (season.phase !== "racing" || results >= AI_LEVEL_LOCK)
        return refuse("the AI level is locked");
      if (
        !Number.isInteger(event.level) ||
        event.level < AI_LEVEL.min ||
        event.level > AI_LEVEL.max
      ) {
        return refuse(`${event.level} is not an AI level`);
      }
      return { ...career, season: { ...season, aiLevel: event.level } };
    }
    case "race-launched": {
      const { attempts } = requireNext(event.round, "scheduled");
      if (season.aiLevel === undefined)
        return refuse("the AI level is not set");
      const changes: Partial<Round> = {
        status: "awaiting-result",
        attempts: attempts + 1,
        launchedAtMs: event.atMs,
      };
      return { ...career, season: withRound(season, event.round, changes) };
    }
    case "race-cancelled":
      requireNext(event.round, "awaiting-result");
      return {
        ...career,
        season: withRound(season, event.round, {
          status: "scheduled",
          launchedAtMs: undefined,
        }),
      };
    case "result-accepted":
      requireNext(event.round, "awaiting-result");
      return acceptResult(career, event.round, event.report, event.damage);
    case "next-season-started": {
      if (season.phase !== "finished")
        return refuse("the season is not finished");
      const teamPrestige = addNewTeams(
        career.teamPrestige,
        catalog.seats,
        career.seed,
      );
      const next = drawSeason({ ...career, teamPrestige }, catalog);
      const offersOpen = message(next.number, "offers-open", {
        // A seat for sale is not a team that wants the driver
        offers: next.offers.filter(({ price }) => price === undefined).length,
      });
      return {
        ...career,
        teamPrestige,
        season: next,
        // Here and not when it finished: until now they were in `season`
        history: career.history.map((past) =>
          past.number === season.number
            ? { ...past, rounds: season.rounds }
            : past,
        ),
        messages: [...career.messages, offersOpen],
      };
    }
    case "message-read":
      return {
        ...career,
        messages: career.messages.map((item) =>
          item.id === event.messageId ? { ...item, read: true } : item,
        ),
      };
  }
};
