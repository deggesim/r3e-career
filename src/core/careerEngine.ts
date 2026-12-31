import type {
  Career,
  CareerEvent,
  CareerMessage,
  Championship,
  LoanMove,
  Offer,
  Round,
  Year,
} from "./careerYear";
import type { CareerCatalog } from "./catalog";
import {
  afterInstalment,
  bankStatusOf,
  covers,
  instalmentOf,
  interestOf,
  payoffOf,
} from "./bank";
import {
  averagePlaceOf,
  balanceOf,
  debriefsOf,
  finalPositionOf,
  hasResult,
  isClosed,
  lastRaceOf,
  nextRaceOf,
  reputationGainOf,
} from "./championship";
import type { Damage } from "./damage";
import {
  isSponsorGoal,
  reputationAfter,
  SPONSOR_GOALS,
  sponsorAmountOf,
  type SponsorGoal,
} from "./ladder";
import { seatPlayer } from "./matchResult";
import {
  isCarOwned,
  ownershipProblem,
  replaceLostLayouts,
  type Owned,
} from "./ownership";
import { FIRST_YEAR } from "./raceDates";
import type { RaceReport } from "./raceReport";
import {
  AI_LEVEL,
  AI_LEVEL_LOCK,
  isFalseStart,
  LOANS,
  RENEWAL_TRUST,
  START_BALANCE,
  START_REPUTATION,
  START_TRUST,
} from "./rules";
import { isRaceMinutes, proposedMinutesOf } from "./series";
import { sponsorsOf } from "./sponsors";
import { drawWinter } from "./winter";

export type NewCareer = Pick<
  Career,
  | "createdAt"
  | "seed"
  | "driverName"
  | "ownedCarIds"
  | "ownedTrackIds"
  | "raceMinutes"
  | "raceFormat"
>;

export const MAX_CONTRACTS = 3;

/** Shows a mistake in the caller: the interface never offers an illegal step. */
const refuse = (reason: string): never => {
  throw new Error(`Illegal career event: ${reason}.`);
};

const message = (
  year: number,
  kind: CareerMessage["kind"],
  params: CareerMessage["params"],
  seriesId?: string,
  round?: number,
  /** Tells apart two letters of the same kind in a year. */
  serial?: number,
): CareerMessage => ({
  id: [year, seriesId, round, kind, serial]
    .filter((part) => part !== undefined)
    .join("-"),
  year,
  seriesId,
  round,
  kind,
  params,
  read: false,
});

/** Puts the career in the winter of that year. */
const openWinter = (
  career: Omit<Career, "year">,
  number: number,
  catalog: CareerCatalog,
): Career => {
  const { offers, prestige } = drawWinter(
    { ...career, number, last: career.history.at(-1) },
    catalog,
  );
  return {
    ...career,
    prestige,
    year: { number, phase: "offers", offers, championships: [] },
  };
};

export const startCareer = (
  options: NewCareer,
  catalog: CareerCatalog,
): Career => {
  const problem = ownershipProblem(options, catalog);
  if (problem) refuse(problem);
  return openWinter(
    {
      schemaVersion: 3,
      ...options,
      reputation: START_REPUTATION,
      balance: START_BALANCE,
      prestige: {},
      history: [],
      messages: [],
    },
    FIRST_YEAR,
    catalog,
  );
};

type SeatChoice = {
  seriesId: string;
  liveryId: number;
  raceMinutes?: number;
  sponsor?: SponsorGoal;
};

const offerOf = ({ offers }: Year, { seriesId, liveryId }: SeatChoice): Offer =>
  offers.find(
    (offer) =>
      offer.seriesId === seriesId && offer.contract.liveryId === liveryId,
  ) ?? refuse(`livery ${liveryId} of ${seriesId} is not on offer`);

/**
 * Why these offers cannot be signed together, or undefined. The screen asks the same
 * question. Throws for a seat that is not on offer.
 */
export const signingProblem = (
  career: Career,
  seats: SeatChoice[],
  catalog: CareerCatalog,
):
  | "none"
  | "too-many"
  | "same-series"
  | "same-dates"
  | "not-owned"
  | "too-expensive"
  | undefined => {
  const offers = seats.map((seat) => offerOf(career.year, seat));
  const hasRepeated = (values: unknown[]) =>
    new Set(values).size < values.length;
  if (offers.length === 0) return "none";
  if (offers.length > MAX_CONTRACTS) return "too-many";
  if (hasRepeated(offers.map(({ seriesId }) => seriesId))) return "same-series";
  if (hasRepeated(offers.map(({ turn }) => turn))) return "same-dates";
  if (!offers.every((offer) => isCarOwned(career, offer, catalog)))
    return "not-owned";
  const total = offers.reduce(
    (sum, { contract }) => sum + (contract.price ?? 0),
    0,
  );
  // The advance of the sponsor comes at once, so it pays for the seats too
  const advance = seats.reduce(
    (sum, { sponsor }, i) =>
      sum + (sponsor ? sponsorAmountOf(offers[i]!.contract, sponsor) : 0),
    0,
  );
  return total > balanceOf(career) + advance ? "too-expensive" : undefined;
};

/** With the sponsor chosen, or with another one: a seat that only a sponsor can pay stays open. */
export const canBeSigned = (
  career: Career,
  seats: SeatChoice[],
  catalog: CareerCatalog,
): boolean =>
  [
    seats,
    ...seats.flatMap((sponsored) =>
      SPONSOR_GOALS.map((sponsor) =>
        seats.map((seat) => ({
          ...seat,
          sponsor: seat === sponsored ? sponsor : undefined,
        })),
      ),
    ),
  ].some((choice) => signingProblem(career, choice, catalog) === undefined);

const withChampionship = (career: Career, changed: Championship): Career => ({
  ...career,
  year: {
    ...career.year,
    championships: career.year.championships.map((each) =>
      each.seriesId === changed.seriesId ? changed : each,
    ),
  },
});

const withRound = (
  championship: Championship,
  index: number,
  changes: Partial<Round>,
): Championship => ({
  ...championship,
  rounds: championship.rounds.map((round, i) =>
    i === index ? { ...round, ...changes } : round,
  ),
});

/** The day of the last race, or the first of the year. */
const todayOf = (year: Year): string =>
  lastRaceOf(year)?.round.date ?? `${year.number}-01-01`;

/** A loan has its number in the career, so two in a year are two letters. */
const loanLetter = (
  { year, loanMoves = [] }: Pick<Career, "year" | "loanMoves">,
  kind: "loan-granted" | "loan-repaid",
  params: CareerMessage["params"],
): CareerMessage =>
  message(
    year.number,
    kind,
    { ...params, date: todayOf(year) },
    undefined,
    undefined,
    loanMoves.length,
  );

/** The race will be run again. Its track may have been removed while it awaited the result. */
const reschedule = (
  career: Career,
  championship: Championship,
  index: number,
  catalog: CareerCatalog,
): Career => {
  const { seriesId, rounds } = withRound(championship, index, {
    status: "scheduled",
    launchedAtMs: undefined,
    aiLevel: undefined,
  });
  return withChampionship(career, {
    ...championship,
    rounds: replaceLostLayouts(career, seriesId, rounds, catalog),
  });
};

/** Closes the year if no championship is still open: the reputation moves. */
const finishIfOver = (career: Career): Career => {
  const { year } = career;
  if (!year.championships.every(isClosed)) return career;
  const reputation = reputationAfter(
    career.reputation,
    year.championships.map((each) => reputationGainOf(each, career.reputation)),
  );
  return {
    ...career,
    reputation,
    balance: balanceOf(career),
    year: {
      ...year,
      phase: "finished",
      result: { reputation },
    },
    messages: [
      ...career.messages,
      message(year.number, "year-summary", {
        reputationChange: reputation - career.reputation,
        reputation,
      }),
    ],
  };
};

const acceptResult = (
  career: Career,
  championship: Championship,
  index: number,
  report: RaceReport,
  damage: Damage | undefined,
  catalog: CareerCatalog,
): Career => {
  const { seriesId, contract } = championship;
  const seated = seatPlayer(report, contract.liveryId);
  if (isFalseStart(seated, contract.liveryId))
    return reschedule(career, championship, index, catalog);

  const raced = withRound(championship, index, {
    status: "done",
    launchedAtMs: undefined,
    report: seated,
    damage,
  });
  const debriefs = debriefsOf(raced);
  const { position, trustChange, trust } = debriefs[index]!;
  const trustBefore = debriefs[index - 1]?.trust ?? START_TRUST;
  const { target } = contract;

  const messages = [...career.messages];
  const write = (
    kind: CareerMessage["kind"],
    params: CareerMessage["params"],
    round?: number,
  ) =>
    messages.push(message(career.year.number, kind, params, seriesId, round));
  // No position means not classified
  const place: CareerMessage["params"] = position === null ? {} : { position };
  write("race-comment", { ...place, target, trustChange, trust }, index);
  if (trustBefore >= RENEWAL_TRUST && trust < RENEWAL_TRUST)
    write("trust-low", { trust }, index);
  if (isClosed(raced))
    write("championship-closed", {
      finalPosition: finalPositionOf(raced),
      averagePlace: Math.round(averagePlaceOf(raced) * 10) / 10,
      target,
    });
  if (isClosed(raced) && raced.sponsor) write("sponsor-closed", {});
  const { loan } = career;
  const after = { ...withChampionship(career, raced), messages };
  if (!loan) return finishIfOver(after);
  const charged = withChampionship(
    after,
    withRound(raced, index, { instalment: instalmentOf(loan) }),
  );
  // An instalment that cannot be paid leaves the loan open below zero: the driver is bankrupt
  if (balanceOf(charged) < 0) return finishIfOver(charged);
  const left = afterInstalment(loan);
  return finishIfOver({
    ...charged,
    loan: left,
    messages: left
      ? messages
      : [
          ...messages,
          loanLetter(charged, "loan-repaid", { amount: loan.amount }),
        ],
  });
};

const changeOwnership = (
  career: Career,
  owned: Owned,
  catalog: CareerCatalog,
): Career => {
  const problem = ownershipProblem(owned, catalog);
  if (problem) refuse(problem);
  const changed = { ...career, ...owned };
  const { year } = changed;
  const replaceIn = <T extends Offer | Championship>(item: T): T => ({
    ...item,
    rounds: replaceLostLayouts(changed, item.seriesId, item.rounds, catalog),
  });
  if (year.phase === "racing")
    return {
      ...changed,
      year: { ...year, championships: year.championships.map(replaceIn) },
    };
  if (year.phase === "finished") return changed;
  const canSign = year.offers.some(
    (offer) =>
      offer.contract.price === undefined && isCarOwned(changed, offer, catalog),
  );
  if (canSign)
    return {
      ...changed,
      year: { ...year, offers: year.offers.map(replaceIn) },
    };
  // The only case in which offers are drawn again: otherwise the player could not go on
  const again = openWinter(changed, year.number, catalog);
  return {
    ...again,
    messages: again.messages.map((item) =>
      item.kind === "offers-open" && item.year === year.number
        ? { ...item, params: { offers: again.year.offers.length } }
        : item,
    ),
  };
};

/** A loan moves money between two races: it takes the date of the one before. */
const withLoanMove = (
  { loanMoves = [], year }: Career,
  kind: LoanMove["kind"],
  amount: number,
): LoanMove[] => [
  ...loanMoves,
  {
    kind,
    amount,
    date: todayOf(year),
    year: year.number,
  },
];

const applyEvent = (
  career: Career,
  event: CareerEvent,
  catalog: CareerCatalog,
): Career => {
  const { year } = career;
  const status = bankStatusOf(career);
  if (
    status === "bankrupt" &&
    event.type !== "message-read" &&
    event.type !== "all-messages-read"
  )
    return refuse("the driver is bankrupt");

  const requireChampionship = (seriesId: string): Championship => {
    const found = year.championships.find((each) => each.seriesId === seriesId);
    return year.phase === "racing" && found && !isClosed(found)
      ? found
      : refuse(`${seriesId} is not being raced`);
  };

  /** Races are run by date, one at a time. */
  const requireNext = (
    { seriesId, round: index }: { seriesId: string; round: number },
    status: Round["status"],
  ): { championship: Championship; round: Round } => {
    const next = nextRaceOf(year);
    if (
      year.phase !== "racing" ||
      next?.championship.seriesId !== seriesId ||
      next.index !== index
    )
      return refuse(`round ${index} of ${seriesId} is not next`);
    return next.round.status === status
      ? next
      : refuse(`round ${index} of ${seriesId} is ${next.round.status}`);
  };

  switch (event.type) {
    case "contracts-signed": {
      if (year.phase !== "offers") return refuse("the winter is over");
      const sponsors = event.seats.flatMap(({ sponsor }) => sponsor ?? []);
      if (sponsors.length > 1 || !sponsors.every(isSponsorGoal))
        return refuse("a year has one sponsor at most, among those that exist");
      const problem = signingProblem(career, event.seats, catalog);
      if (problem) return refuse(`these seats cannot be signed: ${problem}`);
      if (
        event.seats.some(
          ({ raceMinutes }) =>
            raceMinutes !== undefined && !isRaceMinutes(raceMinutes),
        )
      )
        return refuse("a race length is not a number of minutes");
      const championships = event.seats.map((seat): Championship => {
        const { seriesId, contract, grid, rounds } = offerOf(year, seat);
        return {
          seriesId,
          contract,
          grid,
          raceMinutes: seat.raceMinutes ?? proposedMinutesOf(career, seriesId),
          ...(seat.sponsor && {
            sponsor: seat.sponsor,
            sponsorId: sponsorsOf(career.seed, year.number)[seat.sponsor].id,
          }),
          rounds: rounds.map((round) => ({
            ...round,
            status: "scheduled",
            attempts: 0,
          })),
        };
      });
      const sponsored = championships.find(({ sponsor }) => sponsor);
      return {
        ...career,
        year: { ...year, phase: "racing", championships },
        messages: [
          ...career.messages,
          ...championships.map(({ seriesId }) =>
            message(year.number, "team-welcome", {}, seriesId),
          ),
          ...(sponsored
            ? [message(year.number, "sponsor-signed", {}, sponsored.seriesId)]
            : []),
        ],
      };
    }
    case "ai-level-set": {
      const championship = requireChampionship(event.seriesId);
      const results = championship.rounds.filter(
        ({ status }) => status === "done",
      ).length;
      if (results >= AI_LEVEL_LOCK) return refuse("the AI level is locked");
      if (
        !Number.isInteger(event.level) ||
        event.level < AI_LEVEL.min ||
        event.level > AI_LEVEL.max
      )
        return refuse(`${event.level} is not an AI level`);
      return withChampionship(career, {
        ...championship,
        aiLevel: event.level,
      });
    }
    case "loan-taken": {
      const loan = LOANS.find(({ amount }) => amount === event.amount);
      if (career.loan || !loan || !covers(loan, balanceOf(career)))
        return refuse(`the bank does not lend ${event.amount}`);
      const loanMoves = withLoanMove(career, "loan", loan.amount);
      return {
        ...career,
        loan: { ...loan, paid: 0 },
        balance: career.balance + loan.amount,
        loanMoves,
        messages: [
          ...career.messages,
          loanLetter({ year, loanMoves }, "loan-granted", {
            amount: loan.amount,
            races: loan.races,
            instalment: instalmentOf({ ...loan, paid: 0 }),
            interest: interestOf(loan),
          }),
        ],
      };
    }
    case "loan-repaid": {
      const { loan } = career;
      if (!loan || balanceOf(career) < payoffOf(loan))
        return refuse("there is no loan to pay off, or no money for it");
      const loanMoves = withLoanMove(career, "payoff", payoffOf(loan));
      return {
        ...career,
        loan: undefined,
        balance: career.balance - payoffOf(loan),
        loanMoves,
        messages: [
          ...career.messages,
          loanLetter({ year, loanMoves }, "loan-repaid", {
            amount: loan.amount,
          }),
        ],
      };
    }
    case "race-launched": {
      if (status) return refuse("the driver needs a loan first");
      const { championship, round } = requireNext(event, "scheduled");
      if (championship.aiLevel === undefined)
        return refuse("the AI level is not set");
      const launched = withRound(championship, event.round, {
        status: "awaiting-result",
        attempts: round.attempts + 1,
        launchedAtMs: event.atMs,
        aiLevel: championship.aiLevel,
      });
      return withChampionship(career, launched);
    }
    case "race-cancelled": {
      const { championship } = requireNext(event, "awaiting-result");
      return reschedule(career, championship, event.round, catalog);
    }
    case "result-accepted": {
      const { championship } = requireNext(event, "awaiting-result");
      const { round, report, damage } = event;
      return acceptResult(career, championship, round, report, damage, catalog);
    }
    case "championship-withdrawn": {
      const championship = requireChampionship(event.seriesId);
      if (nextRaceOf(year)?.round.status === "awaiting-result")
        return refuse("a race awaits its result");
      if (hasResult(championship))
        return finishIfOver({
          ...withChampionship(career, {
            ...championship,
            rounds: championship.rounds.filter(
              ({ status }) => status === "done",
            ),
            withdrawn: true,
          }),
          messages: championship.sponsor
            ? [
                ...career.messages,
                message(
                  year.number,
                  "sponsor-closed",
                  // No race holds it: another championship may have gone on
                  { date: todayOf(year) },
                  championship.seriesId,
                ),
              ]
            : career.messages,
        });
      // Nothing was raced: it leaves no trace, letters included, and the price of the seat comes back
      const championships = year.championships.filter(
        (each) => each !== championship,
      );
      return finishIfOver({
        ...career,
        year: { ...year, championships },
        messages: career.messages.filter(
          (each) =>
            each.year !== year.number ||
            each.seriesId !== championship.seriesId,
        ),
      });
    }
    case "ownership-changed": {
      const { ownedCarIds, ownedTrackIds } = event;
      return changeOwnership(career, { ownedCarIds, ownedTrackIds }, catalog);
    }
    case "next-year-started": {
      if (year.phase !== "finished") return refuse("the year is not finished");
      if (status) return refuse("the driver needs a loan first");
      const history = [...career.history, { ...year, offers: [] }];
      const next = openWinter({ ...career, history }, year.number + 1, catalog);
      const offersOpen = message(next.year.number, "offers-open", {
        offers: next.year.offers.length,
      });
      return { ...next, messages: [...next.messages, offersOpen] };
    }
    case "message-read":
      return {
        ...career,
        messages: career.messages.map((item) =>
          item.id === event.messageId ? { ...item, read: true } : item,
        ),
      };
    case "all-messages-read":
      return {
        ...career,
        messages: career.messages.map((item) => ({ ...item, read: true })),
      };
  }
};

/** The only way to change a career. Returns a new one, or throws if the event is not allowed now. */
export const applyCareerEvent = (
  career: Career,
  event: CareerEvent,
  catalog: CareerCatalog,
): Career => {
  const after = applyEvent(career, event, catalog);
  if (bankStatusOf(career) === "bankrupt" || bankStatusOf(after) !== "bankrupt")
    return after;
  const { year, messages } = after;
  return {
    ...after,
    messages: [
      ...messages,
      message(year.number, "bankrupt", { date: todayOf(year) }),
    ],
  };
};
