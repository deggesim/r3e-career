import { useTranslation } from "react-i18next";
import type { Championship } from "../../core/careerYear";
import {
  finalPositionOf,
  hasResult,
  sponsorStatusOf,
} from "../../core/championship";
import { MAX_CLEAN_HITS } from "../../core/rules";
import { brandOf } from "../../core/sponsors";
import { positionText } from "../../shared/texts";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import { useSponsorGoal } from "../useSponsorGoal";
import { Facts } from "./Facts";
import { SponsorName } from "./SponsorName";

/** The sponsor of a signed championship: what it asks, how it is going and how it ended. */
export const Sponsor = ({ championship }: { championship: Championship }) => {
  const { t } = useTranslation();
  const money = useMoney();
  const average = useAverage();
  const goalText = useSponsorGoal();
  const status = sponsorStatusOf(championship);
  const brand = brandOf(championship);
  if (!status || !brand) return null;
  const { goal, amount, hits, unclassified, outcome, settlement } = status;
  const soFar = {
    reliability: t("sponsor.unclassified", { races: unclassified }),
    clean: t("sponsor.hits", { hits, max: MAX_CLEAN_HITS }),
    results: average(championship),
    podium: hasResult(championship)
      ? positionText(t, finalPositionOf(championship))
      : "–",
  }[goal];
  return (
    <>
      <Facts
        items={[
          [t("sponsor.title"), <SponsorName key="name" brand={brand} />],
          [t("sponsor.goal"), goalText(championship.contract, goal)],
          [t("sponsor.soFar"), soFar],
          [t("sponsor.advanceLabel"), money(amount)],
        ]}
      />
      {outcome !== "running" && (
        <p>
          {t(`sponsor.${outcome}`, { amount: money(Math.abs(settlement)) })}
        </p>
      )}
    </>
  );
};
