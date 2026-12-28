import { useState, type FormEvent } from "react";
import type { Career } from "../../core/careerYear";
import type { CareerCatalog } from "../../core/catalog";
import type { AppState } from "../../shared/contracts";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { CarPicker } from "../components/CarPicker";
import { MissingTexts } from "../components/MissingTexts";
import { TrackPicker } from "../components/TrackPicker";
import { missingTexts } from "../../shared/texts";
import type { Send } from "../screen";
import styles from "./NewCareer.module.css";

const RACE_MINUTES = 20;

type NewCareerProps = {
  catalog: CareerCatalog;
  problem?: Extract<AppState, { status: "no-career" }>["problem"];
  /** The career that the new one replaces: its choices fill the form. */
  current?: Career;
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
  const [ownedCarIds, setOwnedCarIds] = useState(current?.ownedCarIds ?? []);
  const [ownedTrackIds, setOwnedTrackIds] = useState(
    current?.ownedTrackIds ?? [],
  );
  const missing = missingTexts({ ownedCarIds, ownedTrackIds }, catalog, t);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const created = await onSend({
      type: "create-career",
      driverName,
      ownedCarIds,
      ownedTrackIds,
      raceMinutes: Number(raceMinutes),
    });
    if (created) void navigate("/");
  };

  return (
    <section>
      <h1>{t("newCareer.title")}</h1>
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
        <CarPicker
          catalog={catalog}
          owned={ownedCarIds}
          onChange={setOwnedCarIds}
        />
        <TrackPicker
          catalog={catalog}
          owned={ownedTrackIds}
          onChange={setOwnedTrackIds}
        />
        <div>
          <MissingTexts texts={missing} />
          <div className="actions">
            <button className="primary" disabled={missing.length > 0}>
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
