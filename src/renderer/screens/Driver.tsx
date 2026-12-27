import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { balanceOf, seasonOf } from "../../core/season";
import { positionText } from "../../shared/texts";
import { Facts } from "../components/Facts";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Season.module.css";

export const Driver = ({ state, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const money = useMoney();
  const { driverName, reputation, history, season } = state.career;
  const positions = history.map(({ finalPosition }) => finalPosition);
  const targetsMet = history.filter(
    ({ finalPosition, contract }) => finalPosition <= contract.target,
  );

  const startNextSeason = async () => {
    if (await onSend({ type: "start-next-season" }))
      void navigate("/contracts");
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
            [t("driver.seasons"), history.length],
            [
              t("driver.titles"),
              positions.filter((position) => position === 1).length,
            ],
            [t("driver.targets"), targetsMet.length],
            [
              t("driver.best"),
              positions.length > 0
                ? positionText(t, Math.min(...positions))
                : "–",
            ],
            [t("money.balance"), money(balanceOf(state.career))],
          ]}
        />
      </section>
      <section className={styles.block}>
        <h2>{t("driver.history")}</h2>
        {history.length === 0 ? (
          <p>{t("driver.noHistory")}</p>
        ) : (
          <table className={styles.dense}>
            <thead>
              <tr>
                <th scope="col">{t("driver.season")}</th>
                <th scope="col">{t("driver.team")}</th>
                <th scope="col">{t("driver.level")}</th>
                <th scope="col">{t("driver.target")}</th>
                <th scope="col">{t("driver.result")}</th>
                <th scope="col">{t("driver.trust")}</th>
                <th scope="col">{t("driver.reputation")}</th>
                <th scope="col">{t("money.earnings")}</th>
              </tr>
            </thead>
            <tbody>
              {history.toReversed().map((past) => (
                <tr key={past.number}>
                  <td>
                    {seasonOf(state.career, past.number) ? (
                      <Link to={`/season/${past.number}`}>
                        {t("season.title", { season: past.number })}
                      </Link>
                    ) : (
                      t("season.title", { season: past.number })
                    )}
                  </td>
                  <td>{past.contract.teamName}</td>
                  <td>{past.aiLevel}</td>
                  <td>{t("topTarget", { target: past.contract.target })}</td>
                  <td>{positionText(t, past.finalPosition)}</td>
                  <td>{past.trust}</td>
                  <td>{past.reputationAfter}</td>
                  <td>
                    {past.earnings === undefined
                      ? "–"
                      : money(past.earnings, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <div className="actions">
        {season.phase === "finished" && (
          <button className="primary" onClick={() => void startNextSeason()}>
            {t("home.nextSeason", { season: season.number + 1 })}
          </button>
        )}
        <button onClick={() => void navigate("/new-career")}>
          {t("driver.newCareer")}
        </button>
      </div>
    </>
  );
};
