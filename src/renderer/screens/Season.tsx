import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import type { Championship, Year } from "../../core/careerYear";
import {
  debriefsOf,
  earningsOf,
  finalPositionOf,
  isAiTooStrong,
  isClosed,
  nextRaceOf,
  trustOf,
  yearOf,
} from "../../core/championship";
import { AI_LEVEL } from "../../core/rules";
import { seriesOf } from "../../core/series";
import { dateText, positionText, signed } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Picture } from "../components/Picture";
import { Standings } from "../components/Standings";
import { layoutOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import styles from "./Season.module.css";

const Summary = ({
  championship,
  year: { result },
  isRunningYear,
}: {
  championship: Championship;
  year: Year;
  isRunningYear: boolean;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const average = useAverage();
  const { contract, aiLevel } = championship;
  return (
    <section className={styles.block}>
      <h2>{t("season.summary")}</h2>
      <Facts
        items={[
          [t("season.final"), positionText(t, finalPositionOf(championship))],
          [t("season.average"), average(championship)],
          [t("season.target"), t("averageTarget", { target: contract.target })],
          [
            t("season.trustAtEnd"),
            t("outOf100", { value: trustOf(championship) }),
          ],
          // It moves only when the last championship of the year is over
          result !== undefined && [
            t("season.reputation"),
            t("outOf100", { value: result.reputation }),
          ],
          contract.price !== undefined && [
            t("contracts.price"),
            money(-contract.price, true),
          ],
          [t("money.earnings"), money(earningsOf(championship), true)],
        ]}
      />
      {/* What to do next is said only of the running year */}
      {isRunningYear && result?.debtCleared && <p>{t("money.debtCleared")}</p>}
      {isRunningYear &&
        isAiTooStrong(championship) &&
        aiLevel !== undefined &&
        aiLevel > AI_LEVEL.min && (
          <p>{t("season.lowerLevel", { level: aiLevel })}</p>
        )}
    </section>
  );
};

/** One championship: of the year in the address or of the running one. */
export const Season = ({
  state: { career },
  catalog,
}: Omit<ScreenProps, "onSend">) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const params = useParams();
  const year = yearOf(career, Number(params.year)) ?? career.year;
  const { number, championships } = year;
  const championship =
    championships.find(({ seriesId }) => seriesId === params.seriesId) ??
    nextRaceOf(year)?.championship ??
    championships[0];
  if (!championship)
    return (
      <>
        <h1>{number}</h1>
        <p>{t("season.none", { year: number })}</p>
      </>
    );

  const { seriesId, rounds } = championship;
  const debriefs = debriefsOf(championship);
  const next = rounds.findIndex(({ status }) => status !== "done");

  return (
    <>
      <p className={styles.year}>{number}</p>
      <h1>{seriesOf(seriesId).name}</h1>
      {championships.length > 1 && (
        <nav className={styles.others} aria-label={t("championships")}>
          {championships.map((each) => (
            <Link
              key={each.seriesId}
              to={`/season/${number}/${each.seriesId}`}
              aria-current={each === championship ? "page" : undefined}
            >
              {seriesOf(each.seriesId).name}
            </Link>
          ))}
        </nav>
      )}
      {isClosed(championship) && (
        <Summary
          championship={championship}
          year={year}
          isRunningYear={year === career.year}
        />
      )}
      <section className={styles.block}>
        <h2>{t("season.calendar")}</h2>
        <table className={styles.calendar}>
          <thead>
            <tr>
              <th scope="col">{t("season.round")}</th>
              <th scope="col">{t("season.date")}</th>
              <th scope="col">{t("season.track")}</th>
              <th scope="col">{t("season.result")}</th>
              <th scope="col">{t("season.trust")}</th>
              <th scope="col">{t("money.title")}</th>
            </tr>
          </thead>
          <tbody>
            {rounds.map(({ layoutId, date, status }, index) => {
              const { track, layout } = layoutOf(catalog, layoutId, t);
              const name = [track, layout].filter(Boolean).join(", ");
              const debrief = debriefs[index];
              return (
                <tr key={index} aria-current={index === next || undefined}>
                  <td>{index + 1}</td>
                  <td className={styles.date}>
                    {dateText(i18n.language, date, "short")}
                  </td>
                  <td>
                    <div className={styles.track}>
                      <Picture id={layoutId} kind="track" />
                      {debrief ? (
                        <Link
                          to={`/season/${number}/${seriesId}/race/${index + 1}`}
                        >
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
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
            championship={championship}
            driverName={career.driverName}
            catalog={catalog}
          />
        ) : (
          <p>{t("season.noStandings")}</p>
        )}
      </section>
    </>
  );
};
