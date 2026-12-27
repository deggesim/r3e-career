import type { TFunction } from "i18next";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useParams } from "react-router";
import { fastestMarks, resultMarks, type RaceMark } from "../../core/raceMarks";
import { seasonOf } from "../../core/season";
import type { ReadyState } from "../../shared/contracts";
import { gapText, timeText } from "../../shared/texts";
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
  state: ReadyState;
  marks: RaceMark[];
  /** Says who is not classified: it means nothing for a fast lap. */
  isFinish?: boolean;
};

const Times = ({
  title,
  state: { career, catalog },
  marks,
  isFinish,
}: TimesProps) => {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      {marks.length === 0 ? (
        <p>{t("race.noTimes")}</p>
      ) : (
        <table className={styles.times}>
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
                      ? career.driverName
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

/** One finished race, of any season. */
export const Race = ({ state }: Pick<ScreenProps, "state">) => {
  const { t } = useTranslation();
  const params = useParams();
  const number = Number(params.number);
  const round = Number(params.round);
  const season = seasonOf(state.career, number);
  const report = season?.rounds[round - 1]?.report;
  if (!season?.contract || !report) return <Navigate to="/season" replace />;

  const { liveryId } = season.contract;
  const { track, layout } = layoutOf(state.catalog, report.layoutId, t);
  return (
    <>
      <p className={styles.path}>
        <Link to={`/season/${number}`}>
          {t("season.title", { season: number })}
        </Link>
        {` / ${t("season.round")} ${round}`}
      </p>
      <div className={styles.track}>
        <Picture id={report.layoutId} kind="track" />
        <div>
          <h1>{track}</h1>
          <p className={styles.layout}>{layout}</p>
        </div>
      </div>
      <div className={styles.tables}>
        <Times
          title={t("race.finish")}
          state={state}
          marks={resultMarks(report, liveryId)}
          isFinish
        />
        <Times
          title={t("race.bestLaps")}
          state={state}
          marks={fastestMarks(report, liveryId, "bestLapMs")}
        />
        <Times
          title={t("race.qualifying")}
          state={state}
          marks={fastestMarks(report, liveryId, "qualifyingMs")}
        />
      </div>
    </>
  );
};
