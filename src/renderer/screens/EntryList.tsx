import type { GameCatalog } from "../../core/gameData";
import { texts } from "../../shared/texts";
import styles from "./EntryList.module.css";

const carNumber = (value: string): string => value.replace("#", "");

/** The grid as RaceRoom defines it: every line is a seat the player can be offered. */
export const EntryList = ({ catalog }: { catalog: GameCatalog }) => {
  const teams = new Set(catalog.seats.map((seat) => seat.teamName)).size;
  const seats = catalog.seats.toSorted(
    (a, b) => Number(carNumber(a.number)) - Number(carNumber(b.number)),
  );

  return (
    <section>
      <h1>{texts.entryList.title(catalog.seriesName)}</h1>
      <p>
        {texts.entryList.summary(seats.length, teams, catalog.tracks.length)}
      </p>
      <p>{texts.entryList.next}</p>
      <table className={styles.list}>
        <thead>
          <tr>
            <th scope="col">{texts.entryList.number}</th>
            <th scope="col">{texts.entryList.driver}</th>
            <th scope="col">{texts.entryList.team}</th>
          </tr>
        </thead>
        <tbody>
          {seats.map((seat) => (
            <tr key={seat.liveryId}>
              <td>
                <span className={styles.plate}>{carNumber(seat.number)}</span>
              </td>
              <td>{seat.driverName}</td>
              <td>{seat.teamName}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
