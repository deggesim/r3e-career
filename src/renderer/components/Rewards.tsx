import { useTranslation } from "react-i18next";
import { prizeOf } from "../../core/championship";
import type { Level } from "../../core/series";
import { POINTS, pointsFor } from "../../core/standings";
import { useMoney } from "../useMoney";

/** What each place of a race is worth. The places below give nothing. */
export const Rewards = ({ level }: { level: Level }) => {
  const { t } = useTranslation();
  const money = useMoney();
  return (
    <details>
      <summary>{t("contracts.rewards")}</summary>
      <table className="table w-auto">
        <thead>
          <tr>
            <th scope="col">{t("standings.position")}</th>
            <th scope="col">{t("standings.points")}</th>
            <th scope="col">{t("money.prize")}</th>
          </tr>
        </thead>
        <tbody>
          {POINTS.map((_, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{pointsFor(index + 1)}</td>
              <td>{money(prizeOf(level, index + 1))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
};
