import { useTranslation } from "react-i18next";
import { AI_LEVEL, isAiTooStrong } from "../../core/rules";
import {
  debriefsOf,
  nextRoundOf,
  seasonOf,
  wasDebtCleared,
} from "../../core/season";
import { useParams } from "react-router";
import type { CareerFile } from "../../core/career";
import { positionText, signed } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Picture } from "../components/Picture";
import { RaceTables } from "../components/RaceTables";
import { Standings } from "../components/Standings";
import { layoutOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Season.module.css";

const Summary = ({
  career,
  number,
}: {
  career: CareerFile;
  number: number;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const summary = career.history.find((past) => past.number === number);
  if (!summary) return null;
  // What to do next is said only of the season that has just finished
  const isLast = number === career.season.number;
  const { contract, aiLevel, finalPosition, trust, reputationAfter, earnings } =
    summary;
  return (
    <section className={styles.block}>
      <h2>{t("season.summary")}</h2>
      <Facts
        items={[
          [t("season.final"), positionText(t, finalPosition)],
          [t("season.target"), t("topTarget", { target: contract.target })],
          [t("season.trustAtEnd"), t("outOf100", { value: trust })],
          [t("season.reputation"), t("outOf100", { value: reputationAfter })],
          contract.price !== undefined && [
            t("contracts.price"),
            money(-contract.price, true),
          ],
          [
            t("money.earnings"),
            earnings === undefined ? "–" : money(earnings, true),
          ],
        ]}
      />
      {isLast && wasDebtCleared(career) && <p>{t("money.debtCleared")}</p>}
      {isLast &&
        isAiTooStrong(contract.target, finalPosition) &&
        aiLevel > AI_LEVEL.min && (
          <p>{t("season.lowerLevel", { level: aiLevel })}</p>
        )}
    </section>
  );
};

/** The running season, or the finished one in the address. */
export const Season = ({ state }: Pick<ScreenProps, "state">) => {
  const { t } = useTranslation();
  const money = useMoney();
  const { career, catalog } = state;
  const { number } = useParams();
  const season = seasonOf(career, Number(number)) ?? career.season;
  const debriefs = debriefsOf(season);
  const next = nextRoundOf(season);

  return (
    <>
      <h1>{t("season.title", { season: season.number })}</h1>
      <Summary career={career} number={season.number} />
      <section className={styles.block}>
        <h2>{t("season.calendar")}</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">{t("season.round")}</th>
              <th scope="col">{t("season.track")}</th>
              <th scope="col">{t("season.result")}</th>
              <th scope="col">{t("season.trust")}</th>
              <th scope="col">{t("money.title")}</th>
            </tr>
          </thead>
          <tbody>
            {season.rounds.map(({ layoutId, status }, index) => {
              const { track, layout } = layoutOf(catalog, layoutId, t);
              const debrief = debriefs[index];
              return (
                <tr key={index} aria-current={index === next || undefined}>
                  <td>{index + 1}</td>
                  <td>
                    <div className={styles.track}>
                      <Picture id={layoutId} kind="track" />
                      {[track, layout].filter(Boolean).join(", ")}
                    </div>
                  </td>
                  <td>
                    {debrief && positionText(t, debrief.position)}
                    {index === next &&
                      (status === "awaiting-result"
                        ? t("season.waiting")
                        : t("season.next"))}
                  </td>
                  <td>{debrief && signed(debrief.trustChange)}</td>
                  <td>{debrief && money(debrief.money.net, true)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className={styles.block}>
        <h2>{t("season.standings")}</h2>
        {debriefs.length > 0 ? (
          <Standings
            season={season}
            driverName={career.driverName}
            catalog={catalog}
          />
        ) : (
          <p>{t("season.noStandings")}</p>
        )}
      </section>
      {debriefs.length > 0 && (
        <section className={styles.block}>
          <h2>{t("races.title")}</h2>
          <RaceTables
            season={season}
            driverName={career.driverName}
            catalog={catalog}
          />
        </section>
      )}
    </>
  );
};
