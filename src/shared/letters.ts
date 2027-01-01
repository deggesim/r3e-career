import type { i18n } from "i18next";
import { bankStatusOf } from "../core/bank";
import { MAX_CONTRACTS } from "../core/careerEngine";
import type {
  Career,
  CareerMessage,
  Championship,
  Year,
} from "../core/careerYear";
import type { CareerCatalog } from "../core/catalog";
import {
  averagePlaceOf,
  debriefsOf,
  finalPositionOf,
  isTargetMet,
  lastRaceOf,
  racesOf,
  sponsorStatusOf,
  targetBonusOf,
  trustOf,
  yearOf,
} from "../core/championship";
import { termsOf } from "../core/ladder";
import { createRng } from "../core/random";
import { MAX_CLEAN_HITS, PODIUM_PLACE, RENEWAL_TRUST } from "../core/rules";
import { seriesOf } from "../core/series";
import { brandOf, type Brand } from "../core/sponsors";
import { averageText, dateText, layoutOf, moneyText, signed } from "./texts";

export type Letter = {
  from:
    | { kind: "team"; name: string; liveryId: number }
    | { kind: "sponsor"; name: string; brand: Brand }
    | { kind: "bank" | "agent"; name: string };
  subject: string;
  /** Missing at the end of a year without races. */
  date?: string;
  greeting: string;
  paragraphs: string[];
  signature: string;
};

type Body = Pick<Letter, "subject" | "date" | "paragraphs">;

/** Short of the target by this many places or fewer, the team only encourages. */
const CLOSE = 3;

const raceCaseOf = (position: number | null, target: number) => {
  if (position === null) return "unclassified";
  if (position === 1) return "win";
  if (position <= PODIUM_PLACE) return "podium";
  if (position <= target) return "met";
  return position <= target + CLOSE ? "close" : "far";
};

/** They take turns over the year, so two races in a row never read the same, whatever the team. */
const versionOf = (
  { seed }: Career,
  { number, championships }: Year,
  { seriesId, round }: CareerMessage,
) => {
  const first = Math.floor(createRng(`${seed}:comments:${number}`)() * 3);
  const race = racesOf(championships).findIndex(
    ({ championship, index }) =>
      championship.seriesId === seriesId && index === round,
  );
  return (((first + race) % 3) + 1) as 1 | 2 | 3;
};

/**
 * The save has only the kind and the numbers of a message: the text is written here, from the career. Undefined
 * for a message without its championship or of a kind this version does not know, as an imported save can have.
 */
export const letterOf = (
  message: CareerMessage,
  career: Career,
  catalog: CareerCatalog,
  i18n: i18n,
): Letter | undefined => {
  const { language } = i18n;
  const t = i18n.getFixedT(null, "mail");
  const { kind, params, seriesId, round = 0 } = message;
  const year = yearOf(career, message.year);
  const championship = year?.championships.find(
    (each) => each.seriesId === seriesId,
  );
  const newYear = `${message.year}-01-01`;
  const money = (value: unknown) => moneyText(language, Number(value));
  const trackAndDate = ({ rounds }: Championship, index: number) => ({
    // The texts of the app, not of the letters
    track: layoutOf(catalog, rounds[index]!.layoutId, i18n.t).track,
    date: dateText(language, rounds[index]!.date, "long"),
  });

  const fromTeam = (
    write: (championship: Championship) => Body,
  ): Letter | undefined => {
    if (!championship) return undefined;
    const { teamName: name, liveryId } = championship.contract;
    return {
      from: { kind: "team", name, liveryId },
      greeting: t("greeting.direct", { driver: career.driverName }),
      ...write(championship),
      signature: t("signature.team", { name }),
    };
  };
  const fromSponsor = (
    write: (
      championship: Championship,
      status: NonNullable<ReturnType<typeof sponsorStatusOf>>,
    ) => Body,
  ): Letter | undefined => {
    const status = championship && sponsorStatusOf(championship);
    const brand = championship && brandOf(championship);
    if (!status || !brand) return undefined;
    return {
      from: { kind: "sponsor", name: brand.name, brand },
      greeting: t("greeting.formal", { driver: career.driverName }),
      ...write(championship, status),
      signature: t("signature.sponsor", { name: brand.name }),
    };
  };
  const fromBank = (body: Omit<Body, "date">): Letter => ({
    from: { kind: "bank", name: t("from.bank") },
    greeting: t("greeting.formal", { driver: career.driverName }),
    ...body,
    date: String(params.date),
    signature: t("signature.bank"),
  });
  const fromAgent = (body: Body): Letter => ({
    from: { kind: "agent", name: t("from.agent") },
    greeting: t("greeting.direct", { driver: career.driverName }),
    ...body,
    signature: t("signature.agent"),
  });

  switch (kind) {
    case "team-welcome":
      return fromTeam((each) => {
        const { contract } = each;
        const { target, price, rookie, teamName } = contract;
        const isRenewal = yearOf(career, message.year - 1)?.championships.some(
          (before) =>
            before.seriesId === seriesId &&
            before.contract.teamName === teamName &&
            // Who left, or was dropped, can still get a seat there: it is not a renewal
            !before.withdrawn &&
            trustOf(before) >= RENEWAL_TRUST,
        );
        const reason = isRenewal
          ? "renewal"
          : price !== undefined
            ? "paid"
            : rookie
              ? "rookie"
              : "hired";
        const series = seriesOf(each.seriesId).name;
        return {
          subject: t("welcome.subject", { series }),
          date: newYear,
          paragraphs: [
            t(`welcome.${reason}`, {
              series,
              price: money(price ?? 0),
              salary: money(termsOf(contract).salary),
            }),
            t("welcome.target", { target, trust: RENEWAL_TRUST }),
            t("welcome.firstRace", trackAndDate(each, 0)),
          ],
        };
      });
    case "race-comment":
      return fromTeam((each) => {
        const { rounds, withdrawn } = each;
        const target = Number(params.target);
        const position =
          params.position === undefined ? null : Number(params.position);
        const raceCase = raceCaseOf(position, target);
        const values = {
          position: position ?? 0,
          target,
          track: trackAndDate(each, round).track,
        };
        const next = rounds[round + 1];
        const isOver = bankStatusOf(career) === "bankrupt";
        const paid = debriefsOf(each)[round]?.money.repairs?.paid ?? 0;
        return {
          subject: t(`race.${raceCase}.subject`, values),
          date: rounds[round]!.date,
          paragraphs: [
            t(`race.${raceCase}.${versionOf(career, year!, message)}`, values),
            [
              t("race.trust", {
                change: signed(Number(params.trustChange)),
                trust: params.trust,
              }),
              ...(paid > 0 ? [t("race.repairs", { paid: money(paid) })] : []),
            ].join(" "),
            ...(next && (next.status === "done" || !isOver)
              ? [t("race.next", trackAndDate(each, round + 1))]
              : []),
            ...(next || withdrawn ? [] : [t("race.last")]),
          ],
        };
      });
    case "trust-low":
      return fromTeam(({ rounds, withdrawn }) => {
        const values = { trust: params.trust, limit: RENEWAL_TRUST };
        const { date } = rounds[round]!;
        // In the last race there is nothing left to win back
        return rounds[round + 1] || withdrawn
          ? {
              subject: t("trustLow.subject"),
              date,
              paragraphs: [t("trustLow.body", values), t("trustLow.advice")],
            }
          : {
              subject: t("trustLost.subject"),
              date,
              paragraphs: [t("trustLost.body", values), t("trustLost.others")],
            };
      });
    case "championship-closed":
      return fromTeam((each) => {
        const position = finalPositionOf(each);
        const bonus = targetBonusOf(each);
        const series = seriesOf(each.seriesId).name;
        const outcome =
          position === 1 ? "champion" : isTargetMet(each) ? "met" : "missed";
        return {
          subject: t("closed.subject", { series }),
          date: each.rounds.at(-1)!.date,
          paragraphs: [
            t(`closed.${outcome}`, { position, series }),
            t("closed.average", {
              average: averageText(language, averagePlaceOf(each)),
              target: each.contract.target,
            }),
            ...(bonus > 0 ? [t("closed.bonus", { amount: money(bonus) })] : []),
          ],
        };
      });
    case "sponsor-signed":
      return fromSponsor((each, { goal, amount }) => {
        const series = seriesOf(each.seriesId).name;
        return {
          subject: t("sponsorSigned.subject", { series }),
          date: newYear,
          paragraphs: [
            t(`sponsorSigned.${goal}`, {
              series,
              max: MAX_CLEAN_HITS,
              target: each.contract.target,
              place: PODIUM_PLACE,
            }),
            t("sponsorSigned.terms", {
              amount: money(amount),
              penalty: money(2 * amount),
            }),
          ],
        };
      });
    case "sponsor-closed":
      return fromSponsor((each, { outcome, settlement }) => {
        const series = seriesOf(each.seriesId).name;
        const isMet = outcome === "met";
        const ending = isMet ? "met" : each.withdrawn ? "withdrawn" : "missed";
        const amount = money(Math.abs(settlement));
        return {
          subject: t(`sponsorClosed.${ending}.subject`, { series }),
          date: String(params.date ?? each.rounds.at(-1)!.date),
          paragraphs: [
            t(`sponsorClosed.${ending}.body`, { series }),
            t(`sponsorClosed.${isMet ? "bonus" : "penalty"}`, { amount }),
          ],
        };
      });
    case "loan-granted": {
      const amount = money(params.amount);
      return fromBank({
        subject: t("loanGranted.subject", { amount }),
        paragraphs: [
          t("loanGranted.body", { amount }),
          t("loanGranted.terms", {
            races: params.races,
            instalment: money(params.instalment),
            interest: money(params.interest),
          }),
          t("loanGranted.warning"),
        ],
      });
    }
    case "loan-repaid":
      return fromBank({
        subject: t("loanRepaid.subject"),
        paragraphs: [
          t("loanRepaid.body", { amount: money(params.amount) }),
          t("loanRepaid.again"),
        ],
      });
    case "bankrupt":
      return fromBank({
        subject: t("bankrupt.subject"),
        paragraphs: [t("bankrupt.body"), t("bankrupt.end")],
      });
    case "year-summary": {
      const change = Number(params.reputationChange);
      return fromAgent({
        subject: t("year.subject", { year: message.year }),
        date: year && lastRaceOf(year)?.round.date,
        paragraphs: [
          t(`year.${change > 0 ? "up" : change < 0 ? "down" : "same"}`, {
            change: signed(change),
            reputation: params.reputation,
          }),
          t("year.meaning"),
        ],
      });
    }
    case "offers-open":
      return fromAgent({
        subject: t("offers.subject"),
        date: newYear,
        paragraphs: [
          t("offers.body", {
            count: Number(params.offers),
            year: message.year,
          }),
          t("offers.advice", { max: MAX_CONTRACTS }),
        ],
      });
    default:
      return undefined;
  }
};
