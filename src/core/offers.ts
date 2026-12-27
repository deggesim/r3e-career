import type { Contract } from "./career";
import type { Seat } from "./gameData";
import { createRng, shuffle, type Rng } from "./random";
import { RENEWAL_TRUST, SEAT_PRICE, targetFor } from "./rules";

const PRESTIGE = { min: 10, max: 95 };
/** How far above the player's reputation a team still looks. */
const REACH = 20;
/** How far above that a team still sells a seat. */
const PAID_REACH = 20;
const NEW_OFFERS = 2;

const teamsOf = (seats: Seat[]): string[] => [
  ...new Set(seats.map((seat) => seat.teamName)),
];

/** Evenly spread values, so every career has strong and weak teams. */
export const drawPrestige = (
  seats: Seat[],
  seed: string,
): Record<string, number> => {
  const teams = shuffle(teamsOf(seats), createRng(`${seed}:prestige`));
  const step = (PRESTIGE.max - PRESTIGE.min) / Math.max(1, teams.length - 1);
  return Object.fromEntries(
    teams.map((team, index) => [team, Math.round(PRESTIGE.min + index * step)]),
  );
};

/** A game update can add teams during a career. The others keep their value. */
export const addNewTeams = (
  prestige: Record<string, number>,
  seats: Seat[],
  seed: string,
): Record<string, number> => {
  const added = teamsOf(seats).filter((team) => prestige[team] === undefined);
  const draw = (team: string) =>
    Math.round(
      PRESTIGE.min +
        createRng(`${seed}:prestige:${team}`)() * (PRESTIGE.max - PRESTIGE.min),
    );
  return {
    ...prestige,
    ...Object.fromEntries(added.map((team) => [team, draw(team)])),
  };
};

type OfferConditions = {
  seats: Seat[];
  prestige: Record<string, number>;
  reputation: number;
  /** The season that has just finished. */
  last?: { contract: Contract; trust: number };
};

/**
 * The renewal first, then the best teams within reach: always at least one offer. Last, a seat
 * for sale in the best team just out of reach.
 */
export const drawOffers = (
  { seats, prestige, reputation, last }: OfferConditions,
  rng: Rng,
): Contract[] => {
  const prestigeOf = (team: string) => prestige[team] ?? PRESTIGE.min;
  const offerFrom = (teamName: string): Contract => ({
    teamName,
    liveryId: shuffle(
      seats.filter((seat) => seat.teamName === teamName),
      rng,
    )[0]!.liveryId,
    target: targetFor(prestigeOf(teamName)),
  });

  const canStay =
    last &&
    last.trust >= RENEWAL_TRUST &&
    seats.some((seat) => seat.liveryId === last.contract.liveryId);
  const renewal = canStay
    ? [
        {
          // Not the price: a seat is bought once
          teamName: last.contract.teamName,
          liveryId: last.contract.liveryId,
          target: targetFor(prestigeOf(last.contract.teamName)),
        },
      ]
    : [];

  const teams = teamsOf(seats).sort((a, b) => prestigeOf(b) - prestigeOf(a));
  const interested = teams
    .filter(
      (team) =>
        team !== last?.contract.teamName &&
        prestigeOf(team) <= reputation + REACH,
    )
    .slice(0, NEW_OFFERS)
    .map(offerFrom);

  const wanted = [...renewal, ...interested];
  const offers = wanted.length > 0 ? wanted : [offerFrom(teams.at(-1)!)];

  const reach = reputation + REACH;
  const seller = teams.find(
    (team) =>
      prestigeOf(team) > reach &&
      prestigeOf(team) <= reach + PAID_REACH &&
      team !== last?.contract.teamName &&
      offers.every(({ teamName }) => teamName !== team),
  );
  return seller
    ? [
        ...offers,
        {
          ...offerFrom(seller),
          price: SEAT_PRICE * (prestigeOf(seller) - reach),
        },
      ]
    : offers;
};
