import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import type { Championship, Year } from "../../core/careerYear";
import {
  debriefsOf,
  earningsOf,
  finalPositionOf,
  hasResult,
  isAiTooStrong,
  isClosed,
  nextRaceOf,
  racesOf,
  trustOf,
  yearOf,
} from "../../core/championship";
import { AI_LEVEL } from "../../core/rules";
import { seriesOf } from "../../core/series";
import { layoutOf, dateText, positionText, signed } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Picture } from "../components/Picture";
import { Rewards } from "../components/Rewards";
import { Sponsor } from "../components/Sponsor";
import { Standings } from "../components/Standings";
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
      {isRunningYear &&
        isAiTooStrong(championship) &&
        aiLevel !== undefined &&
        aiLevel > AI_LEVEL.min && (
          <p>{t("season.lowerLevel", { level: aiLevel })}</p>
        )}
    </section>
  );
};

/** The races of a year by date: of all its championships, or of one with its standings. */
export const Season = ({
  state: { career },
  catalog,
}: Omit<ScreenProps, "onSend">) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const titleId = useId();
  const params = useParams();
  const year = yearOf(career, Number(params.year)) ?? career.year;
  const { number, championships } = year;
  if (championships.length === 0)
    return (
      <>
        <h1>{number}</h1>
        <p>{t("season.none", { year: number })}</p>
      </>
    );

  const hasFilter = championships.length > 1;
  const chosen = hasFilter
    ? championships.find(({ seriesId }) => seriesId === params.seriesId)
    : championships[0];
  const shown = chosen ? [chosen] : championships;
  const debriefs = new Map(shown.map((each) => [each, debriefsOf(each)]));
  const next = nextRaceOf({ championships: shown })?.round;

  return (
    <>
      <p className={styles.year}>{number}</p>
      <h1 id={chosen ? undefined : titleId}>
        {chosen && (
          <>
            <Picture id={chosen.contract.liveryId} kind="car" isLarge />{" "}
          </>
        )}
        {chosen ? seriesOf(chosen.seriesId).name : t("season.calendar")}
      </h1>
      {hasFilter && (
        <nav className={styles.filter} aria-label={t("championships")}>
          <Link
            to={`/season/${number}`}
            aria-current={chosen ? undefined : "page"}
          >
            {t("season.all")}
          </Link>
          {championships.map((each) => (
            <Link
              key={each.seriesId}
              to={`/season/${number}/${each.seriesId}`}
              aria-current={each === chosen ? "page" : undefined}
            >
              {seriesOf(each.seriesId).name}
            </Link>
          ))}
        </nav>
      )}
      {shown
        .filter(({ withdrawn }) => withdrawn)
        .map(({ seriesId }) => (
          <p key={seriesId} className="notice">
            {t("season.withdrawn", { series: seriesOf(seriesId).name })}
          </p>
        ))}
      {chosen && isClosed(chosen) && (
        <Summary
          championship={chosen}
          year={year}
          isRunningYear={year === career.year}
        />
      )}
      {chosen && <Sponsor championship={chosen} />}
      {chosen && <Rewards level={chosen.contract.level} />}
      <section className={styles.block}>
        {chosen && <h2 id={titleId}>{t("season.calendar")}</h2>}
        <table
          className={`table ${styles.calendar} ${styles.dense}`}
          aria-labelledby={titleId}
        >
          <thead>
            <tr>
              <th scope="col">{t("season.date")}</th>
              {!chosen && <th scope="col">{t("season.series")}</th>}
              <th scope="col">{t("season.round")}</th>
              <th scope="col">{t("season.track")}</th>
              <th scope="col">{t("season.result")}</th>
              <th scope="col">{t("season.trust")}</th>
              <th scope="col">{t("money.title")}</th>
            </tr>
          </thead>
          <tbody>
            {racesOf(shown).map(({ championship, index, round }) => {
              const { seriesId } = championship;
              const { layoutId, date, status } = round;
              const { track, layout } = layoutOf(catalog, layoutId, t);
              const name = [track, layout].filter(Boolean).join(", ");
              const debrief = debriefs.get(championship)?.[index];
              return (
                <tr
                  key={`${seriesId}-${index}`}
                  aria-current={round === next || undefined}
                >
                  <td className={styles.whole}>
                    <time dateTime={date}>
                      {dateText(i18n.language, date, "short")}
                    </time>
                  </td>
                  {!chosen && <td>{seriesOf(seriesId).name}</td>}
                  <td>{index + 1}</td>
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
                    {round === next &&
                      (status === "awaiting-result"
                        ? t("season.waiting")
                        : t("season.next"))}
                  </td>
                  <td>{debrief && signed(debrief.trustChange)}</td>
                  <td className={styles.whole}>
                    {debrief && money(debrief.money.net, true)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {chosen && (
        <section className={styles.block}>
          <h2>{t("season.standings")}</h2>
          {hasResult(chosen) ? (
            <Standings
              championship={chosen}
              driverName={career.driverName}
              catalog={catalog}
            />
          ) : (
            <p>{t("season.noStandings")}</p>
          )}
        </section>
      )}
    </>
  );
};
