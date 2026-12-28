import { useTranslation } from "react-i18next";
import type { Championship } from "../core/careerYear";
import { averagePlaceOf, isClosed, isTargetMet } from "../core/championship";
import { averageText } from "../shared/texts";

/** Writes the average place so far and, at the end of a championship, whether it met the target. */
export const useAverage = () => {
  const { t, i18n } = useTranslation();
  return (championship: Championship) => {
    // Without a race the average is the target itself
    if (!championship.rounds.some(({ report }) => report)) return "–";
    const average = averageText(i18n.language, averagePlaceOf(championship));
    // Leaving halfway neither meets nor misses it
    if (championship.withdrawn || !isClosed(championship)) return average;
    return t(isTargetMet(championship) ? "averageMet" : "averageMissed", {
      average,
    });
  };
};
