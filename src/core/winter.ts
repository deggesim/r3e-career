import { drawCalendar } from "./calendar";
import type { Career, Championship, Offer, Year } from "./careerYear";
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
  isOpen,
  MAX_FIRST_OFFERS,
  PAID_REACH,
  PRESTIGE,
  reachOf,
  seatPriceOf,
  targetOf,
} from "./ladder";
import { datesByTurn, TURNS } from "./raceDates";
import { createRng, shuffle } from "./random";
import { RENEWAL_TRUST } from "./rules";
import { seriesOf } from "./series";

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
    const band = bandOf(prestigeOf(seriesId, teamName));
    const cars = gridSizeOf(seatsOf(catalog, seriesId));
    return {
      seriesId,
      turn: turns.get(seriesId)!,
      contract: {
        teamName,
        liveryId,
        band,
        level: levelOf(seriesId),
        target: targetOf(band, cars),
      },
    };
  };

  // The price is not renewed: a seat is bought once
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
  const offerBest = (candidates: Candidate[], isForSale = false): boolean => {
    const [best] = shuffle(bestTeam(candidates), rng);
    if (!best) return false;
    const { seriesId, seat, prestige } = best;
    const offer = seatFor(seriesId, seat.teamName, seat.liveryId);
    if (isForSale)
      offer.contract.price = seatPriceOf(
        levelOf(seriesId),
        prestige,
        reputation,
      );
    offers.push(offer);
    return true;
  };

  /** Goes through the series at random until one gives a seat. */
  const offerFromAny = (
    seriesIds: string[],
    candidatesIn: (seriesId: string) => Candidate[],
  ): void => {
    for (const id of shuffle(seriesIds, rng))
      if (offerBest(candidatesIn(id))) return;
  };

  if (last) {
    const highest = Math.max(...open.map(levelOf));
    offerFromAny(
      open.filter((id) => levelOf(id) === highest),
      seatsWithinReach,
    );
    offerFromAny(
      open.filter((id) => lastTeams.has(id)),
      (id) => seatsBetween(id, prestigeOf(id, lastTeams.get(id)!), reachIn(id)),
    );
    offerBest(
      open.flatMap((id) =>
        seatsBetween(id, reachIn(id), reachIn(id) + PAID_REACH),
      ),
      true,
    );
    const waiting = shuffle(open, rng);
    while (offers.length < MAX_OFFERS && waiting.length > 0) {
      const used = new Set(offers.map(({ turn }) => turn));
      const free = waiting.findIndex((id) => !used.has(turns.get(id)!));
      const [next] = waiting.splice(Math.max(0, free), 1);
      offerBest(seatsWithinReach(next!));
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
  if (isFreeMissing && level1.length > 0) {
    const lowest = Math.min(...level1.map(({ prestige }) => prestige));
    const weakest = level1.filter(({ prestige }) => prestige === lowest);
    const isSeller = ({ seriesId, seat }: Candidate) =>
      offers.some(
        (offer) =>
          offer.seriesId === seriesId &&
          offer.contract.teamName === seat.teamName,
      );
    const others = weakest.filter(
      (candidate) => !isSeller(candidate) && !isTaken(candidate),
    );
    const forSale = offers.splice(0);
    offerBest(others.length > 0 ? others : weakest);
    // A team never sells a seat while it gives one: the free seat replaces the one for sale
    if (others.length > 0) offers.push(...forSale);
  }
  return offers;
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
