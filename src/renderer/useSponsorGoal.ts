import { useTranslation } from "react-i18next";
import type { Contract } from "../core/careerYear";
import type { SponsorGoal } from "../core/ladder";
import { MAX_CLEAN_HITS, PODIUM_PLACE } from "../core/rules";

/** Writes what a sponsor asks for with this contract. */
export const useSponsorGoal = () => {
  const { t } = useTranslation();
  return ({ target }: Contract, goal: SponsorGoal) =>
    goal === "results"
      ? t("averageTarget", { target })
      : t(`sponsor.goals.${goal}`, {
          max: MAX_CLEAN_HITS,
          place: PODIUM_PLACE,
        });
};
