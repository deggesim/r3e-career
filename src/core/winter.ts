import { drawCalendar } from "./calendar";
import type { Career, Championship, Contract, Offer, Year } from "./careerYear";
import {
  seatsOf,
  type CareerCatalog,
  type CarSeat,
  type CatalogSeries,
} from "./catalog";
import { trustOf } from "./championship";
import { drawGrid, gridSizeOf } from "./grid";
import {
  bandOf,
  freeReachOf,
  isOpen,
  isUnknown,
  MAX_FIRST_OFFERS,
  PRESTIGE,
  reachOf,
  seatPriceOf,
  targetOf,
  termsOf,
} from "./ladder";
import { datesByTurn, TURNS } from "./raceDates";
import { createRng, shuffle } from "./random";
import { RENEWAL_TRUST, ROOKIE_SEAT_PRICE } from "./rules";
import { ALL_LEVELS, seriesOf } from "./series";

export const MAX_OFFERS = 6;

type WinterInput = Pick<
  Career,
  "seed" | "reputation" | "ownedCarIds" | "ownedTrackIds" | "prestige"
> & {
  number: number;
  /** The year that has just finished. Missing in the first winter. */
  last?: Year;
};

/** An offer before its grid and its rounds, which all the offers of a series share. */
type Seat = Omit<Offer, "grid" | "rounds">;

type Candidate = { seriesId: string; seat: CarSeat; prestige: number };

/** Evenly spread in a new series. A game update can add teams later: the others keep their value. */
const drawPrestige = (
  { id, seats }: CatalogSeries,
  seed: string,
  known: Record<string, number> | undefined,
): Record<string, number> => {
  const teams = [...new Set(seats.map((seat) => seat.teamName))];
  const key = `${seed}:prestige:${id}`;
  const range = PRESTIGE.max - PRESTIGE.min;
  if (!known) {
    const step = range / Math.max(1, teams.length - 1);
    return Object.fromEntries(
      shuffle(teams, createRng(key)).map((team, index) => [
        team,
        Math.round(PRESTIGE.min + index * step),
      ]),
    );
  }
  const added = teams.filter((team) => known[team] === undefined);
  return {
    ...known,
    ...Object.fromEntries(
      added.map((team) => [
        team,
        Math.round(PRESTIGE.min + createRng(`${key}:${team}`)() * range),
      ]),
    ),
  };
};

const levelOf = (seriesId: string) => seriesOf(seriesId).level;

/** A series without a family is a family by itself. */
const familyOf = (seriesId: string): string =>
  seriesOf(seriesId).family ?? seriesId;

/** Series with different turns never race on the same day, so every renewal can be signed. */
const dealTurns = (
  { seed, number }: WinterInput,
  renewed: string[],
  open: string[],
): Map<string, number> => {
  const rng = createRng(`${seed}:turns-dealt:${number}`);
  const others = open.filter((id) => !renewed.includes(id));
  const order = [...shuffle(renewed, rng), ...shuffle(others, rng)];
  return new Map(order.map((id, index) => [id, index % TURNS]));
};

const drawSeats = (
  input: WinterInput,
  catalog: CareerCatalog,
  prestige: Career["prestige"],
): Seat[] => {
  const { seed, number, reputation, ownedCarIds, last } = input;
  const rng = createRng(`${seed}:offers:${number}`);
  const isOwned = (seat: CarSeat) => ownedCarIds.includes(seat.carId);
  const prestigeOf = (seriesId: string, teamName: string) =>
    prestige[seriesId]?.[teamName] ?? PRESTIGE.min;
  const reachIn = (seriesId: string) => reachOf(levelOf(seriesId), reputation);
  const freeReachIn = (seriesId: string) =>
    freeReachOf(levelOf(seriesId), reputation);

  const raced = last?.championships ?? [];
  const lastTeams = new Map(
    raced.map(({ seriesId, contract }) => [seriesId, contract.teamName]),
  );
  const canStay = (championship: Championship) =>
    !championship.withdrawn &&
    trustOf(championship) >= RENEWAL_TRUST &&
    seatsOf(catalog, championship.seriesId).some(
      (seat) =>
        seat.liveryId === championship.contract.liveryId && isOwned(seat),
    );
  const renewed = raced.filter(canStay);
  const open = catalog.series
    .filter(
      ({ id, seats }) => isOpen(levelOf(id), reputation) && seats.some(isOwned),
    )
    .map(({ id }) => id);
  const turns = dealTurns(
    input,
    renewed.map(({ seriesId }) => seriesId),
    open,
  );

  const seatFor = (
    seriesId: string,
    teamName: string,
    liveryId: number,
  ): Seat => {
    const prestige = prestigeOf(seriesId, teamName);
    const level = levelOf(seriesId);
    const band = bandOf(prestige);
    const cars = gridSizeOf(seatsOf(catalog, seriesId));
    const price = seatPriceOf(level, prestige, reputation);
    return {
      seriesId,
      turn: turns.get(seriesId)!,
      contract: {
        teamName,
        liveryId,
        band,
        level,
        target: targetOf(band, cars),
        ...(price !== undefined && { price }),
      },
    };
  };

  // A renewal costs too: above level 1 the driver pays every year
  const offers = renewed.map(({ seriesId, contract }): Seat => ({
    ...seatFor(seriesId, contract.teamName, contract.liveryId),
    isRenewal: true,
  }));

  const ownedSeats = (seriesId: string): Candidate[] =>
    seatsOf(catalog, seriesId)
      .filter(isOwned)
      .map((seat) => ({
        seriesId,
        seat,
        prestige: prestigeOf(seriesId, seat.teamName),
      }));

  /** The livery, or its driver, already has an offer in the series. An empty name identifies nobody. */
  const isTaken = ({ seriesId, seat }: Candidate): boolean =>
    seatsOf(catalog, seriesId).some(
      ({ liveryId, driverName }) =>
        (liveryId === seat.liveryId ||
          (driverName !== "" && driverName === seat.driverName)) &&
        offers.some(({ contract }) => contract.liveryId === liveryId),
    );

  /** The seats that can still be offered, in teams with prestige above `above` and up to `upTo`. */
  const seatsBetween = (
    seriesId: string,
    above: number,
    upTo: number,
  ): Candidate[] => {
    const isFamilyUsed = offers.some(
      (offer) =>
        !offer.isRenewal && familyOf(offer.seriesId) === familyOf(seriesId),
    );
    if (isFamilyUsed) return [];
    return ownedSeats(seriesId).filter(
      (candidate) =>
        candidate.prestige > above &&
        candidate.prestige <= upTo &&
        candidate.seat.teamName !== lastTeams.get(seriesId) &&
        !isTaken(candidate),
    );
  };
  const seatsWithinReach = (seriesId: string) =>
    seatsBetween(seriesId, -Infinity, reachIn(seriesId));
  const freeSeats = (seriesId: string) =>
    seatsBetween(seriesId, -Infinity, freeReachIn(seriesId));

  /** The seats of the most prestigious team, at random among equals. */
  const bestTeam = (candidates: Candidate[]): Candidate[] => {
    const teams = Map.groupBy(
      candidates,
      ({ seriesId, seat }) => `${seriesId}:${seat.teamName}`,
    );
    return (
      shuffle([...teams.values()], rng).sort(
        ([a], [b]) => b!.prestige - a!.prestige,
      )[0] ?? []
    );
  };

  /** A seat of that team. False if there is none. */
  const offerBest = (candidates: Candidate[]): boolean => {
    const [best] = shuffle(bestTeam(candidates), rng);
    if (!best) return false;
    const { seriesId, seat } = best;
    offers.push(seatFor(seriesId, seat.teamName, seat.liveryId));
    return true;
  };

  /** Goes through the series at random until one gives a seat. False if none does. */
  const offerFromAny = (
    seriesIds: string[],
    candidatesIn: (seriesId: string) => Candidate[],
  ): boolean =>
    shuffle(seriesIds, rng).some((id) => offerBest(candidatesIn(id)));

  if (last) {
    const highest = Math.max(...open.map(levelOf));
    offerFromAny(
      open.filter((id) => levelOf(id) === highest),
      seatsWithinReach,
    );
    // Talent: a seat without a price, as high as a team gives one. Level 1 comes last, with the others
    ALL_LEVELS.toReversed().some(
      (level) =>
        level > 1 &&
        offerFromAny(
          open.filter((id) => levelOf(id) === level),
          freeSeats,
        ),
    );
    offerFromAny(
      open.filter((id) => lastTeams.has(id)),
      (id) => seatsBetween(id, prestigeOf(id, lastTeams.get(id)!), reachIn(id)),
    );
    const waiting = shuffle(open, rng);
    while (offers.length < MAX_OFFERS && waiting.length > 0) {
      const used = new Set(offers.map(({ turn }) => turn));
      const free = waiting.findIndex((id) => !used.has(turns.get(id)!));
      const [next] = waiting.splice(Math.max(0, free), 1);
      offerBest(freeSeats(next!));
    }
  } else {
    open
      .filter((id) => levelOf(id) === 1)
      .slice(0, MAX_FIRST_OFFERS)
      .forEach((id) => offerBest(seatsWithinReach(id)));
  }

  // Who cannot pay must have a seat too: one of the weakest teams gives it, whatever the rules above
  const isFreeMissing = offers.every(
    ({ contract }) => contract.price !== undefined,
  );
  const level1 = open.filter((id) => levelOf(id) === 1).flatMap(ownedSeats);
  if (isFreeMissing) {
    const lowest = Math.min(...level1.map(({ prestige }) => prestige));
    offerBest(level1.filter(({ prestige }) => prestige === lowest));
  }
  if (!isUnknown(reputation)) return offers;

  const [free] = shuffle(
    offers.filter(({ contract }) => contract.level === 1),
    rng,
  );
  return offers.map((offer) =>
    offer.contract.level === 1
      ? {
          ...offer,
          contract: {
            ...offer.contract,
            rookie: true,
            ...(offer !== free && { price: ROOKIE_SEAT_PRICE }),
          },
        }
      : offer,
  );
};

/** One race of salary, so who has none gets no bonus. */
const withTargetBonus = (contract: Contract): Contract => {
  const { salary } = termsOf(contract);
  return salary > 0 ? { ...contract, targetBonus: salary } : contract;
};

/** Prestige gains the series and teams that had none; the others keep theirs. */
export const drawWinter = (
  input: WinterInput,
  catalog: CareerCatalog,
): { offers: Offer[]; prestige: Career["prestige"] } => {
  const { seed, number, ownedTrackIds } = input;
  const prestige = {
    ...input.prestige,
    ...Object.fromEntries(
      catalog.series.map((series) => [
        series.id,
        drawPrestige(series, seed, input.prestige[series.id]),
      ]),
    ),
  };
  const seats = drawSeats(input, catalog, prestige);
  const dates = datesByTurn(number, seed);

  // The key of each draw holds only the series, so its offers get the same grid and calendar
  const offers = seats.map((offer): Offer => {
    const { seriesId, turn } = offer;
    const kept = seats
      .filter((other) => other.seriesId === seriesId)
      .map(({ contract }) => contract.liveryId);
    const calendar = drawCalendar(
      catalog.tracks,
      ownedTrackIds,
      createRng(`${seed}:calendar:${number}:${seriesId}`),
    );
    return {
      ...offer,
      contract: withTargetBonus(offer.contract),
      grid: drawGrid(
        seatsOf(catalog, seriesId),
        kept,
        createRng(`${seed}:grid:${number}:${seriesId}`),
      ),
      rounds: calendar.map((layoutId, round) => ({
        layoutId,
        date: dates[turn]![round]!,
      })),
    };
  });
  return { offers, prestige };
};
