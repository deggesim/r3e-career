import { useTranslation } from "react-i18next";
import type { Championship } from "../../core/careerYear";
import type { CareerCatalog } from "../../core/catalog";
import { standingsOf } from "../../core/championship";
import { seatOf } from "../lookup";
import { Car } from "./Car";

/** Cars shown when only the player's part of the standings matters. */
const NEARBY = 5;

type StandingsProps = {
  championship: Championship;
  driverName: string;
  catalog: CareerCatalog;
  /** Only the cars around the player. */
  nearby?: boolean;
};

export const Standings = ({
  championship,
  driverName,
  catalog,
  nearby,
}: StandingsProps) => {
  const { t } = useTranslation();
  const { contract, rounds } = championship;
  const all = standingsOf(championship);
  const own = all.findIndex(({ liveryId }) => liveryId === contract.liveryId);
  const last = Math.max(0, all.length - NEARBY);
  const first = nearby ? Math.min(last, Math.max(0, own - 2)) : 0;
  const rows = all.slice(first, nearby ? first + NEARBY : undefined);

  /** A car removed by a game update keeps the name it raced with. */
  const nameInResults = (liveryId: number) =>
    rounds
      .flatMap(({ report }) => report?.entries ?? [])
      .find((entry) => entry.liveryId === liveryId)?.driverName;

  return (
    <table className="table">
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
                <Car liveryId={liveryId} number={seat?.number} />
              </td>
              <td>
                {isPlayer
                  ? driverName
                  : (seat?.driverName ?? nameInResults(liveryId))}
              </td>
              <td>{isPlayer ? contract.teamName : seat?.teamName}</td>
              <td>{points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
