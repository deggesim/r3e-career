import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import {
  balanceOf,
  earningsOf,
  finalPositionOf,
  isTargetMet,
  trustOf,
} from "../../core/championship";
import { seriesOf } from "../../core/series";
import { positionText } from "../../shared/texts";
import { Facts } from "../components/Facts";
import type { ScreenProps } from "../screen";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import styles from "./Season.module.css";

export const Driver = ({
  state: { career },
  onSend,
}: Omit<ScreenProps, "catalog">) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const money = useMoney();
  const average = useAverage();
  const { driverName, reputation, history, year } = career;
  const years = [...history, ...(year.phase === "finished" ? [year] : [])];
  const past = years.flatMap(({ number, result, championships }) =>
    championships.map((championship) => ({
      number,
      result,
      championship,
      position: finalPositionOf(championship),
    })),
  );
  // Leaving halfway gives neither a title nor a target
  const complete = past.filter(({ championship }) => !championship.withdrawn);
  const positions = complete.map(({ position }) => position);

  const startNextYear = async () => {
    if (await onSend({ type: "start-next-year" })) void navigate("/contracts");
  };

  return (
    <>
      <h1>{driverName}</h1>
      <Facts
        items={[[t("driver.reputation"), t("outOf100", { value: reputation })]]}
      />
      <p>{t("driver.reputationHelp")}</p>
      <section className={styles.block}>
        <h2>{t("driver.totals")}</h2>
        <Facts
          items={[
            [t("driver.years"), years.length],
            [
              t("driver.titles"),
              positions.filter((position) => position === 1).length,
            ],
            [
              t("driver.targets"),
              complete.filter(({ championship }) => isTargetMet(championship))
                .length,
            ],
            [
              t("driver.best"),
              positions.length > 0
                ? positionText(t, Math.min(...positions))
                : "–",
            ],
            [t("money.balance"), money(balanceOf(career))],
          ]}
        />
      </section>
      <section className={styles.block}>
        <h2>{t("driver.history")}</h2>
        {past.length === 0 ? (
          <p>{t("driver.noHistory")}</p>
        ) : (
          <table className={styles.dense}>
            <thead>
              <tr>
                <th scope="col">{t("driver.year")}</th>
                <th scope="col">{t("driver.series")}</th>
                <th scope="col">{t("driver.team")}</th>
                <th scope="col">{t("driver.level")}</th>
                <th scope="col">{t("driver.result")}</th>
                <th scope="col">{t("season.average")}</th>
                <th scope="col">{t("driver.trust")}</th>
                <th scope="col">{t("driver.reputation")}</th>
                <th scope="col">{t("money.earnings")}</th>
              </tr>
            </thead>
            <tbody>
              {past
                .toReversed()
                .map(({ number, result, championship, position }) => {
                  const { seriesId, contract, aiLevel } = championship;
                  return (
                    <tr key={`${number}-${seriesId}`}>
                      <td>{number}</td>
                      <td>
                        <Link to={`/season/${number}/${seriesId}`}>
                          {seriesOf(seriesId).name}
                        </Link>
                      </td>
                      <td>{contract.teamName}</td>
                      <td>{aiLevel}</td>
                      <td>{positionText(t, position)}</td>
                      <td>{average(championship)}</td>
                      <td>{trustOf(championship)}</td>
                      <td>{result?.reputation}</td>
                      <td>{money(earningsOf(championship), true)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </section>
      <div className="actions">
        {year.phase === "finished" && (
          <button className="primary" onClick={() => void startNextYear()}>
            {t("home.nextYear", { year: year.number + 1 })}
          </button>
        )}
        <button onClick={() => void navigate("/new-career")}>
          {t("driver.newCareer")}
        </button>
      </div>
    </>
  );
};
