import type { TFunction } from "i18next";
import type { CareerMessage } from "../core/career";

/** The sentences that need some logic. Every word is in `locales/`. */

export const signed = (value: number) => `${value > 0 ? "+" : ""}${value}`;

export const positionText = (t: TFunction, position: number | null) =>
  position === null ? t("notClassified") : t("position", { position });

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

export const mailText = (t: TFunction, { kind, params }: CareerMessage) => {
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
    case "season-summary":
      return t("mail.season-summary", {
        position: params.finalPosition,
        target: params.target,
        change: signed(Number(params.reputationChange)),
      });
    case "offers-open":
      return t("mail.offers-open", { count: Number(params.offers) });
  }
};
