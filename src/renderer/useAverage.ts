import { useTranslation } from "react-i18next";
import type { Championship } from "../core/careerYear";
import { averagePlaceOf, isTargetMet } from "../core/championship";
import { averageText } from "../shared/texts";

/** Writes the average place of a closed championship, and whether it met the target. */
export const useAverage = () => {
  const { t, i18n } = useTranslation();
  return (championship: Championship) =>
    t(isTargetMet(championship) ? "averageMet" : "averageMissed", {
      average: averageText(i18n.language, averagePlaceOf(championship)),
    });
};
