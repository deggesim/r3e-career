import { useTranslation } from "react-i18next";
import type { Season } from "../../core/career";
import type { GameCatalog } from "../../core/gameData";
import { standingsOf } from "../../core/season";
import { seatOf } from "../lookup";
import { Picture } from "./Picture";
import { Plate } from "./Plate";
import styles from "./RaceTables.module.css";

/** Cars shown when only the player's part of the standings matters. */
const NEARBY = 5;

type StandingsProps = {
  season: Season;
  driverName: string;
  catalog: GameCatalog;
  /** Only the cars around the player. */
  nearby?: boolean;
};

export const Standings = ({
  season,
  driverName,
  catalog,
  nearby,
}: StandingsProps) => {
  const { t } = useTranslation();
  const all = standingsOf(season);
  const own = all.findIndex(
    ({ liveryId }) => liveryId === season.contract?.liveryId,
  );
  const last = Math.max(0, all.length - NEARBY);
  const first = nearby ? Math.min(last, Math.max(0, own - 2)) : 0;
  const rows = all.slice(first, nearby ? first + NEARBY : undefined);

  /** A car removed by a game update keeps the name it raced with. */
  const nameInResults = (liveryId: number) =>
    season.rounds
      .flatMap(({ report }) => report?.entries ?? [])
      .find((entry) => entry.liveryId === liveryId)?.driverName;

  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t("standings.position")}</th>
          <th scope="col">{t("standings.number")}</th>
          <th scope="col">{t("standings.driver")}</th>
          <th scope="col">{t("standings.team")}</th>
          <th scope="col">{t("standings.points")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ liveryId, points }, index) => {
          const seat = seatOf(catalog, liveryId);
          const isPlayer = first + index === own;
          return (
            <tr key={liveryId} aria-current={isPlayer || undefined}>
              <td>{first + index + 1}</td>
              <td>
                <div className={styles.car}>
                  <Plate number={seat?.number} />
                  <Picture id={liveryId} kind="car" />
                </div>
              </td>
              <td>
                {isPlayer
                  ? driverName
                  : (seat?.driverName ?? nameInResults(liveryId))}
              </td>
              <td>{isPlayer ? season.contract?.teamName : seat?.teamName}</td>
              <td>{points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
