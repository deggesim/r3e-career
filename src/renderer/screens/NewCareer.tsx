import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Career } from "../../core/careerYear";
import type { CareerCatalog } from "../../core/catalog";
import { MAX_CAREER_NAME, type AppState } from "../../shared/contracts";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { RACE_FORMATS, type RaceFormat } from "../../core/series";
import { CarPicker } from "../components/CarPicker";
import { Icon } from "../components/Icon";
import { MissingTexts } from "../components/MissingTexts";
import { TrackPicker } from "../components/TrackPicker";
import { missingTexts } from "../../shared/texts";
import type { Send } from "../screen";
import styles from "./NewCareer.module.css";

type NewCareerProps = {
  catalog: CareerCatalog;
  /** The open career: its choices fill the form. */
  current?: Career;
  ownedImport?: AppState["ownedImport"];
  onSend: Send;
};

type Imported = Extract<
  NonNullable<AppState["ownedImport"]>,
  { status: "done" }
>;

type CareerFormProps = Pick<
  NewCareerProps,
  "catalog" | "current" | "onSend"
> & {
  imported?: Imported;
};

const KeepCareer = ({ onSend }: Pick<NewCareerProps, "onSend">) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const keep = () => {
    void onSend({ type: "cancel-import" });
    void navigate("/careers");
  };
  return (
    <button className="btn btn-outline-secondary" type="button" onClick={keep}>
      <Icon name="arrow-return-left" />
      {t("newCareer.keep")}
    </button>
  );
};

const CareerForm = ({
  catalog,
  current,
  imported,
  onSend,
}: CareerFormProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [driverName, setDriverName] = useState(current?.driverName ?? "");
  const [name, setName] = useState("");
  const [raceFormat, setRaceFormat] = useState<RaceFormat>(
    current?.raceFormat ?? "normal",
  );
  const [ownedCarIds, setOwnedCarIds] = useState(
    imported?.ownedCarIds ?? current?.ownedCarIds ?? [],
  );
  const [ownedTrackIds, setOwnedTrackIds] = useState(
    imported?.ownedTrackIds ?? current?.ownedTrackIds ?? [],
  );
  const missing = missingTexts({ ownedCarIds, ownedTrackIds }, catalog, t);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const created = await onSend({
      type: "create-career",
      driverName,
      name,
      ownedCarIds,
      ownedTrackIds,
      raceFormat,
    });
    if (created) void navigate("/");
  };

  const isShort =
    imported &&
    (imported.cars.read < imported.cars.declared ||
      imported.tracks.read < imported.tracks.declared);

  return (
    <>
      {imported && (
        <p className="notice">
          {t("import.done", {
            cars: imported.cars.read,
            tracks: imported.tracks.read,
          })}{" "}
          {isShort &&
            t("import.short", {
              cars: imported.cars.declared,
              tracks: imported.tracks.declared,
            })}
        </p>
      )}
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <div className={styles.field}>
          <label htmlFor="driver-name">{t("newCareer.driverName")}</label>
          <input
            className="form-control"
            id="driver-name"
            required
            pattern=".*\S.*"
            maxLength={40}
            value={driverName}
            onChange={(event) => setDriverName(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="career-name">{t("careers.name")}</label>
          <input
            className="form-control"
            id="career-name"
            maxLength={MAX_CAREER_NAME}
            value={name}
            aria-describedby="career-name-help"
            onChange={(event) => setName(event.target.value)}
          />
          <p id="career-name-help" className={styles.help}>
            {t("careers.nameHelp")}
          </p>
        </div>
        <div className={styles.field}>
          <label htmlFor="race-format">{t("newCareer.raceFormat")}</label>
          <select
            id="race-format"
            className={`form-select ${styles.format}`}
            value={raceFormat}
            aria-describedby="race-help"
            onChange={(event) =>
              setRaceFormat(event.target.value as RaceFormat)
            }
          >
            {RACE_FORMATS.map((format) => (
              <option key={format} value={format}>
                {t(`newCareer.formats.${format}`)}
              </option>
            ))}
          </select>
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
            <button className="btn btn-primary" disabled={missing.length > 0}>
              <Icon name="skip-forward-fill" />
              {t("newCareer.start")}
            </button>
            {current && <KeepCareer onSend={onSend} />}
          </div>
        </div>
      </form>
    </>
  );
};

/** First what the player owns, read from RaceRoom or ticked by hand, then the career. */
export const NewCareer = ({
  catalog,
  current,
  ownedImport,
  onSend,
}: NewCareerProps) => {
  const { t } = useTranslation();
  const [isByHand, setIsByHand] = useState(false);
  const imported = ownedImport?.status === "done" ? ownedImport : undefined;
  const isRunning = ownedImport?.status === "running";
  const step = imported || isByHand ? "career" : isRunning ? "reading" : "ask";

  // The buttons of a step disappear with it: the focus goes to the title, not to the start of the page
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) title.current?.focus();
    shown.current = step;
  }, [step]);

  return (
    <section>
      <h1 ref={title} tabIndex={-1}>
        {t("newCareer.title")}
      </h1>
      {step === "career" ? (
        <CareerForm
          catalog={catalog}
          current={current}
          imported={imported}
          onSend={onSend}
        />
      ) : (
        <div className={styles.step}>
          <h2>{t("import.title")}</h2>
          {step === "reading" ? (
            <p role="status">{t("import.reading")}</p>
          ) : (
            <p className={styles.help}>{t("import.help")}</p>
          )}
          {ownedImport?.status === "failed" && (
            <p role="alert" className="notice">
              {t(`import.failed.${ownedImport.reason}`)}
            </p>
          )}
          <div className="actions">
            {step === "reading" ? (
              <button
                className="btn btn-outline-secondary"
                onClick={() => void onSend({ type: "cancel-import" })}
              >
                <Icon name="x-lg" />
                {t("import.cancel")}
              </button>
            ) : (
              <>
                <button
                  className="btn btn-primary"
                  onClick={() => void onSend({ type: "import-owned" })}
                >
                  <Icon name="box-arrow-in-down" />
                  {t("import.start")}
                </button>
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    void onSend({ type: "cancel-import" });
                    setIsByHand(true);
                  }}
                >
                  <Icon name="hand-index" />
                  {t("import.manual")}
                </button>
              </>
            )}
            {current && <KeepCareer onSend={onSend} />}
          </div>
        </div>
      )}
    </section>
  );
};
