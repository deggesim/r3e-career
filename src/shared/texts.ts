import type { TFunction } from "i18next";
import { missingLayouts } from "../core/calendar";
import type { CareerMessage } from "../core/careerYear";
import type { CareerCatalog } from "../core/catalog";
import { ownsCarOf, type Owned } from "../core/ownership";

/** The sentences that need some logic. Every word is in `locales/`. */

export const signed = (value: number) => `${value > 0 ? "+" : ""}${value}`;

export const moneyText = (language: string, value: number, signed = false) =>
  new Intl.NumberFormat(language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
    signDisplay: signed ? "exceptZero" : "auto",
    // Italian and Spanish would write 1500 next to 24.300
    useGrouping: "always",
  }).format(value);

export const percentText = (language: string, share: number) =>
  new Intl.NumberFormat(language, { style: "percent" }).format(share);

/** An average place. */
export const averageText = (language: string, value: number) =>
  new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);

/** `date` is UTC, written "2027-03-07". Long: "Sunday 7 March 2027". Short: "7 Mar". Numeric: "07/03/2027". */
export const dateText = (
  language: string,
  date: string,
  style: "long" | "short" | "numeric",
) => {
  const isEnglish = language === "en";
  const text = new Intl.DateTimeFormat(
    // Plain English would put the month before the day
    isEnglish ? "en-GB" : language,
    {
      timeZone: "UTC",
      ...{
        long: {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        } as const,
        short: { day: "numeric", month: "short" } as const,
        numeric: {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        } as const,
      }[style],
    },
  ).format(new Date(date));
  return isEnglish ? text.replace(",", "") : text;
};

const pad = (value: number, length: number) =>
  String(value).padStart(length, "0");

/** A lap or a race, with a point in every language, as on RaceRoom's screens. */
export const timeText = (ms: number) => {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000) % 60;
  const seconds = `${pad(Math.floor(ms / 1000) % 60, 2)}.${pad(ms % 1000, 3)}`;
  return hours > 0
    ? `${hours}:${pad(minutes, 2)}:${seconds}`
    : `${minutes}:${seconds}`;
};

export const gapText = (ms: number) => {
  const size = Math.abs(ms);
  return `${ms < 0 ? "-" : "+"}${size < 60_000 ? (size / 1000).toFixed(3) : timeText(size)}`;
};

export const positionText = (t: TFunction, position: number | null) =>
  position === null ? t("notClassified") : t("position", { position });

/** What the player must still own before a career can go on. */
export const missingTexts = (
  { ownedCarIds, ownedTrackIds }: Owned,
  catalog: CareerCatalog,
  t: TFunction,
): string[] => {
  const count = missingLayouts(catalog.tracks, ownedTrackIds);
  return [
    ...(ownsCarOf(1, ownedCarIds, catalog) ? [] : [t("noFirstCar")]),
    ...(count > 0 ? [t("moreLayouts", { count })] : []),
  ];
};

/** Why a race moved the trust of the team. */
export const debriefReason = (
  t: TFunction,
  target: number,
  position: number | null,
  change: number,
) => {
  if (position === null) return t("debrief.unclassified");
  const places = Math.abs(target - position);
  if (places === 0) return t("debrief.exact");
  const reason = t(`debrief.${position < target ? "better" : "worse"}`, {
    count: places,
    target,
  });
  const max = Math.abs(change);
  return places > max ? `${reason} ${t("debrief.limit", { max })}` : reason;
};

export const mailText = (
  t: TFunction,
  language: string,
  { kind, params }: CareerMessage,
) => {
  switch (kind) {
    case "race-comment": {
      const { position, target } = params;
      if (position === undefined) return t("mail.missed");
      return Number(position) <= Number(target)
        ? t("mail.met", { position })
        : t("mail.notEnough", { position, target });
    }
    case "trust-low":
      return t("mail.trust-low", { trust: params.trust });
    case "championship-closed":
      return t("mail.championship-closed", {
        position: params.finalPosition,
        average: averageText(language, Number(params.averagePlace)),
        target: params.target,
      });
    case "year-summary":
      return t("mail.year-summary", {
        change: signed(Number(params.reputationChange)),
        reputation: params.reputation,
      });
    case "offers-open":
      return t("mail.offers-open", { count: Number(params.offers) });
  }
};
