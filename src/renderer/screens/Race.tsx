import type { CareerCatalog } from "../../core/catalog";
import type { TFunction } from "i18next";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useParams } from "react-router";
import { fastestMarks, resultMarks, type RaceMark } from "../../core/raceMarks";
import { yearOf } from "../../core/championship";
import { seriesOf } from "../../core/series";
import { dateText, gapText, timeText } from "../../shared/texts";
import { Car } from "../components/Car";
import { Picture } from "../components/Picture";
import { layoutOf, seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import styles from "./Race.module.css";

const timeOf = (
  t: TFunction,
  { lapsDown, timeMs, gapMs }: RaceMark,
): string => {
  if (lapsDown !== undefined) return t("race.lapsDown", { count: lapsDown });
  if (timeMs !== undefined) return timeText(timeMs);
  return gapMs === undefined ? "–" : gapText(gapMs);
};

type TimesProps = {
  title: string;
  catalog: CareerCatalog;
  driverName: string;
  marks: RaceMark[];
  /** Says who is not classified: it means nothing for a fast lap. */
  isFinish?: boolean;
};

const Times = ({ title, catalog, driverName, marks, isFinish }: TimesProps) => {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      {marks.length === 0 ? (
        <p>{t("race.noTimes")}</p>
      ) : (
        <table className={`table ${styles.times}`}>
          <thead>
            <tr>
              <th scope="col">{t("standings.position")}</th>
              <th scope="col">{t("standings.number")}</th>
              <th scope="col">{t("standings.driver")}</th>
            </tr>
          </thead>
          <tbody>
            {marks.map((mark, index) => {
              const { entry, isPlayer, isClassified } = mark;
              const seat = seatOf(catalog, entry.liveryId);
              return (
                <tr key={index} aria-current={isPlayer || undefined}>
                  <td>{index + 1}</td>
                  <td>
                    <Car liveryId={entry.liveryId} number={seat?.number} />
                  </td>
                  <td>
                    {isPlayer
                      ? driverName
                      : (seat?.driverName ?? entry.driverName)}
                    <div className={styles.time}>
                      {isFinish && !isClassified
                        ? t("notClassified")
                        : timeOf(t, mark)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
};

/** One finished race, of any year. */
export const Race = ({
  state: { career },
  catalog,
}: Omit<ScreenProps, "onSend">) => {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const year = Number(params.year);
  const number = Number(params.round);
  const championship = yearOf(career, year)?.championships.find(
    ({ seriesId }) => seriesId === params.seriesId,
  );
  const round = championship?.rounds[number - 1];
  if (!championship || !round?.report) return <Navigate to="/season" replace />;

  const { report, date } = round;
  const { seriesId, contract } = championship;
  const { liveryId } = contract;
  const { track, layout } = layoutOf(catalog, report.layoutId, t);
  const shared = { catalog, driverName: career.driverName };
  return (
    <>
      <p className={styles.path}>
        <Link to={`/season/${year}/${seriesId}`}>
          {`${year} · ${seriesOf(seriesId).name}`}
        </Link>
        {` / ${t("season.round")} ${number}`}
      </p>
      <div className={styles.track}>
        <Picture id={report.layoutId} kind="track" />
        <div>
          <h1>{track}</h1>
          <p className={styles.layout}>{layout}</p>
          <p className={styles.date}>
            <time dateTime={date}>{dateText(i18n.language, date, "long")}</time>
          </p>
        </div>
      </div>
      <div className={styles.tables}>
        <Times
          title={t("race.finish")}
          {...shared}
          marks={resultMarks(report, liveryId)}
          isFinish
        />
        <Times
          title={t("race.bestLaps")}
          {...shared}
          marks={fastestMarks(report, liveryId, "bestLapMs")}
        />
        <Times
          title={t("race.qualifying")}
          {...shared}
          marks={fastestMarks(report, liveryId, "qualifyingMs")}
        />
      </div>
    </>
  );
};
