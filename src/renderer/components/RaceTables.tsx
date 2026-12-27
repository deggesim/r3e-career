import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Season } from "../../core/career";
import type { GameCatalog } from "../../core/gameData";
import { fastestMarks, resultMarks, type RaceMark } from "../../core/raceMarks";
import type { RaceReport } from "../../core/raceReport";
import { gapText, timeText } from "../../shared/texts";
import { layoutOf, seatOf } from "../lookup";
import { Picture } from "./Picture";
import { Plate } from "./Plate";
import styles from "./RaceTables.module.css";

const TABLES = ["results", "bestLaps", "qualifying"] as const;
type Table = (typeof TABLES)[number];

const marksOf = (
  table: Table,
  report: RaceReport,
  playerLiveryId: number,
): RaceMark[] => {
  switch (table) {
    case "results":
      return resultMarks(report, playerLiveryId);
    case "bestLaps":
      return fastestMarks(report, playerLiveryId, "bestLapMs");
    case "qualifying":
      return fastestMarks(report, playerLiveryId, "qualifyingMs");
  }
};

const markText = (
  t: TFunction,
  table: Table,
  { isClassified, lapsDown, timeMs, gapMs }: RaceMark,
): string => {
  if (table === "results" && !isClassified) return t("notClassified");
  if (lapsDown !== undefined) return t("races.lapsDown", { count: lapsDown });
  if (timeMs !== undefined) return timeText(timeMs);
  return gapMs === undefined ? "–" : gapText(gapMs);
};

type RaceTablesProps = {
  season: Season;
  driverName: string;
  catalog: GameCatalog;
};

/** Every finished race of a season side by side: a column per race, a row per place. */
export const RaceTables = ({
  season: { contract, rounds },
  driverName,
  catalog,
}: RaceTablesProps) => {
  const { t } = useTranslation();
  const [table, setTable] = useState<Table>("results");
  if (!contract) return null;

  const races = rounds.flatMap(({ report, layoutId }, index) =>
    report
      ? [
          {
            number: index + 1,
            layoutId,
            ...layoutOf(catalog, layoutId, t),
            marks: marksOf(table, report, contract.liveryId),
          },
        ]
      : [],
  );
  const places = Math.max(0, ...races.map(({ marks }) => marks.length));

  return (
    <>
      <div
        role="group"
        aria-label={t("races.title")}
        className={styles.choices}
      >
        {TABLES.map((choice) => (
          <button
            key={choice}
            aria-pressed={choice === table}
            onClick={() => setTable(choice)}
          >
            {t(`races.${choice}`)}
          </button>
        ))}
      </div>
      {places === 0 ? (
        <p>{t("races.noTimes")}</p>
      ) : (
        // Eight races never fit: the arrow keys scroll the box when it has the focus
        <div
          role="region"
          aria-label={t(`races.${table}`)}
          tabIndex={0}
          className={styles.scroll}
        >
          <table aria-label={t(`races.${table}`)}>
            <thead>
              <tr>
                <th scope="col">{t("standings.position")}</th>
                {races.map(({ number, layoutId, track, layout }) => (
                  <th key={number} scope="col">
                    <div className={styles.race}>
                      <Picture id={layoutId} kind="track" />
                      <div>
                        {number}. {track}
                        <div>{layout}</div>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: places }, (_, index) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  {races.map(({ number, marks }) => {
                    const mark = marks[index];
                    if (!mark) return <td key={number}>–</td>;
                    const { entry, isPlayer } = mark;
                    const seat = seatOf(catalog, entry.liveryId);
                    return (
                      <td key={number} aria-current={isPlayer || undefined}>
                        <div className={styles.car}>
                          <Plate number={seat?.number} />
                          <Picture id={entry.liveryId} kind="car" />
                          <div>
                            {isPlayer
                              ? driverName
                              : (seat?.driverName ?? entry.driverName)}
                            <div className={styles.time}>
                              {markText(t, table, mark)}
                            </div>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};
