import { useTranslation } from "react-i18next";
import type { CareerFile } from "../../core/career";
import type { GameCatalog } from "../../core/gameData";
import { standingsOf } from "../../core/season";
import { seatOf } from "../lookup";
import { Plate } from "./Plate";

/** Cars shown when only the player's part of the standings matters. */
const NEARBY = 5;

type StandingsProps = {
  career: CareerFile;
  catalog: GameCatalog;
  /** Only the cars around the player. */
  nearby?: boolean;
};

export const Standings = ({ career, catalog, nearby }: StandingsProps) => {
  const { t } = useTranslation();
  const { season, driverName } = career;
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
                <Plate number={seat?.number} />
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
