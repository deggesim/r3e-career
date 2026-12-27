import { useState, type FormEvent } from "react";
import { missingLayouts } from "../../core/calendar";
import type { CareerFile } from "../../core/career";
import type { GameCatalog } from "../../core/gameData";
import type { AppState } from "../../shared/contracts";
import { texts } from "../../shared/texts";
import type { Screen, Send } from "../screen";
import styles from "./NewCareer.module.css";

const RACE_MINUTES = 20;

type NewCareerProps = {
  catalog: GameCatalog;
  problem?: Extract<AppState, { status: "no-career" }>["problem"];
  /** The career that the new one replaces: its choices fill the form. */
  current?: CareerFile;
  onSend: Send;
  onOpen: (screen: Screen) => void;
};

export const NewCareer = ({
  catalog,
  problem,
  current,
  onSend,
  onOpen,
}: NewCareerProps) => {
  const [driverName, setDriverName] = useState(current?.driverName ?? "");
  const [raceMinutes, setRaceMinutes] = useState(
    String(current?.raceMinutes ?? RACE_MINUTES),
  );
  const [owned, setOwned] = useState(current?.ownedTrackIds ?? []);
  const missing = missingLayouts(catalog.tracks, owned);
  const teams = new Set(catalog.seats.map((seat) => seat.teamName)).size;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const created = await onSend({
      type: "create-career",
      driverName,
      ownedTrackIds: owned,
      raceMinutes: Number(raceMinutes),
    });
    if (created) onOpen("home");
  };

  return (
    <section>
      <h1>{texts.newCareer.title}</h1>
      <p>
        {texts.newCareer.series(
          catalog.seriesName,
          catalog.seats.length,
          teams,
        )}
      </p>
      {problem && <p className="notice">{texts.newCareer.problems[problem]}</p>}
      {current && (
        <p className="notice">{texts.newCareer.replaces(current.driverName)}</p>
      )}
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <div className={styles.field}>
          <label htmlFor="driver-name">{texts.newCareer.driverName}</label>
          <input
            id="driver-name"
            required
            pattern=".*\S.*"
            maxLength={40}
            value={driverName}
            onChange={(event) => setDriverName(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="race-minutes">{texts.newCareer.raceMinutes}</label>
          <input
            id="race-minutes"
            className={styles.minutes}
            type="number"
            required
            min={1}
            value={raceMinutes}
            aria-describedby="race-help"
            onChange={(event) => setRaceMinutes(event.target.value)}
          />
          <p id="race-help" className={styles.help}>
            {texts.newCareer.raceHelp}
          </p>
        </div>
        <fieldset className={styles.tracks}>
          <legend>
            <h2>{texts.newCareer.tracks}</h2>
          </legend>
          <p className={styles.help}>{texts.newCareer.tracksHelp}</p>
          <div className="actions">
            <button
              type="button"
              onClick={() => setOwned(catalog.tracks.map(({ id }) => id))}
            >
              {texts.newCareer.all}
            </button>
            <button type="button" onClick={() => setOwned([])}>
              {texts.newCareer.none}
            </button>
          </div>
          <ul className={styles.list}>
            {catalog.tracks.map(({ id, name }) => (
              <li key={id}>
                <label>
                  <input
                    type="checkbox"
                    checked={owned.includes(id)}
                    onChange={(event) =>
                      setOwned(
                        event.target.checked
                          ? [...owned, id]
                          : owned.filter((ownedId) => ownedId !== id),
                      )
                    }
                  />
                  {name}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div>
          <p role="status" className={styles.help}>
            {missing > 0 && texts.missingLayouts(missing)}
          </p>
          <div className="actions">
            <button className="primary" disabled={missing > 0}>
              {texts.newCareer.start}
            </button>
            {current && (
              <button type="button" onClick={() => onOpen("driver")}>
                {texts.newCareer.keep}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};
