import { useState, type FormEvent } from "react";
import { missingLayouts } from "../../core/calendar";
import type { CareerFile } from "../../core/career";
import type { GameCatalog } from "../../core/gameData";
import type { AppState } from "../../shared/contracts";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { Send } from "../screen";
import styles from "./NewCareer.module.css";

const RACE_MINUTES = 20;

type NewCareerProps = {
  catalog: GameCatalog;
  problem?: Extract<AppState, { status: "no-career" }>["problem"];
  /** The career that the new one replaces: its choices fill the form. */
  current?: CareerFile;
  onSend: Send;
};

export const NewCareer = ({
  catalog,
  problem,
  current,
  onSend,
}: NewCareerProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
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
    if (created) void navigate("/");
  };

  return (
    <section>
      <h1>{t("newCareer.title")}</h1>
      <p>
        {t("newCareer.series", {
          series: catalog.seriesName,
          cars: catalog.seats.length,
          teams,
        })}
      </p>
      {problem && (
        <p className="notice">{t(`newCareer.problems.${problem}`)}</p>
      )}
      {current && (
        <p className="notice">
          {t("newCareer.replaces", { driver: current.driverName })}
        </p>
      )}
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <div className={styles.field}>
          <label htmlFor="driver-name">{t("newCareer.driverName")}</label>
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
          <label htmlFor="race-minutes">{t("newCareer.raceMinutes")}</label>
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
            {t("newCareer.raceHelp")}
          </p>
        </div>
        <fieldset className={styles.tracks}>
          <legend>
            <h2>{t("newCareer.tracks")}</h2>
          </legend>
          <p className={styles.help}>{t("newCareer.tracksHelp")}</p>
          <div className="actions">
            <button
              type="button"
              onClick={() => setOwned(catalog.tracks.map(({ id }) => id))}
            >
              {t("newCareer.all")}
            </button>
            <button type="button" onClick={() => setOwned([])}>
              {t("newCareer.none")}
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
            {missing > 0 && t("missingLayouts", { count: missing })}
          </p>
          <div className="actions">
            <button className="primary" disabled={missing > 0}>
              {t("newCareer.start")}
            </button>
            {current && (
              <button type="button" onClick={() => void navigate("/driver")}>
                {t("newCareer.keep")}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};
