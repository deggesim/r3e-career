import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import {
  balanceOf,
  earningsOf,
  finalPositionOf,
  isTargetMet,
  trustOf,
} from "../../core/championship";
import { isOpen, LEVELS } from "../../core/ladder";
import { ownsCarOf } from "../../core/ownership";
import { livingCostsOf } from "../../core/rules";
import { ALL_LEVELS, seriesOf } from "../../core/series";
import { positionText } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { NextYear } from "../components/NextYear";
import type { ScreenProps } from "../screen";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import ownStyles from "./Driver.module.css";
import styles from "./Season.module.css";

export const Driver = ({ state, catalog, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const money = useMoney();
  const average = useAverage();
  const { career } = state;
  const { driverName, reputation, history, year, ownedCarIds } = career;
  const years = [...history, ...(year.phase === "finished" ? [year] : [])];
  // Leaving halfway gives neither a title nor a target
  const complete = years
    .flatMap(({ championships }) => championships)
    .filter(({ withdrawn }) => !withdrawn);
  const positions = complete.map(finalPositionOf);
  const balance = balanceOf(career);
  const livingCosts = livingCostsOf(balance);

  const newCareer = (
    <button onClick={() => void navigate("/new-career")}>
      {t("driver.newCareer")}
    </button>
  );

  return (
    <>
      <h1>{driverName}</h1>
      <Facts
        items={[[t("driver.reputation"), t("outOf100", { value: reputation })]]}
      />
      <p>{t("driver.reputationHelp")}</p>
      <section className={styles.block} aria-labelledby="levels">
        <h2 id="levels">{t("driver.levels")}</h2>
        <ul className={ownStyles.levels}>
          {ALL_LEVELS.map((level) => (
            <li key={level}>
              <span className={ownStyles.name}>{t("level", { level })}</span>
              {isOpen(level, reputation) ? (
                <div>
                  <p>{t("driver.open")}</p>
                  {!ownsCarOf(level, ownedCarIds, catalog) && (
                    <p>
                      {t("driver.noCar")}{" "}
                      <Link to="/garage">{t("driver.addCar")}</Link>
                    </p>
                  )}
                </div>
              ) : (
                <p className={ownStyles.closed}>
                  {t("driver.opensAt", { reputation: LEVELS[level].opensAt })}
                </p>
              )}
            </li>
          ))}
        </ul>
        <p>
          <Link to="/garage">{t("driver.garage")}</Link>
        </p>
      </section>
      <section className={styles.block}>
        <h2>{t("driver.totals")}</h2>
        <Facts
          items={[
            [t("driver.years"), years.length],
            [
              t("driver.titles"),
              positions.filter((position) => position === 1).length,
            ],
            [t("driver.targets"), complete.filter(isTargetMet).length],
            [
              t("driver.best"),
              positions.length > 0
                ? positionText(t, Math.min(...positions))
                : "–",
            ],
            [t("money.balance"), money(balance)],
            year.phase !== "finished" &&
              livingCosts > 0 && [
                t("money.livingCostsNow"),
                money(livingCosts),
              ],
          ]}
        />
      </section>
      <section className={styles.block}>
        <h2>{t("driver.history")}</h2>
        {years.length === 0 ? (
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
              {years.toReversed().map(({ number, result, championships }) =>
                championships.length === 0 ? (
                  <tr key={number}>
                    <td>{number}</td>
                    <td colSpan={6}>{t("season.none", { year: number })}</td>
                    <td>{result?.reputation}</td>
                    <td />
                  </tr>
                ) : (
                  championships.toReversed().map((championship) => {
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
                        <td>
                          {positionText(t, finalPositionOf(championship))}
                        </td>
                        <td>{average(championship)}</td>
                        <td>{trustOf(championship)}</td>
                        <td>{result?.reputation}</td>
                        <td className={styles.whole}>
                          {money(earningsOf(championship), true)}
                        </td>
                      </tr>
                    );
                  })
                ),
              )}
            </tbody>
          </table>
        )}
      </section>
      {year.phase === "finished" ? (
        <NextYear state={state} onSend={onSend}>
          {newCareer}
        </NextYear>
      ) : (
        <div className="actions">{newCareer}</div>
      )}
    </>
  );
};
