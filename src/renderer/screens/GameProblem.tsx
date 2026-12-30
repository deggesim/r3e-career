import { useTranslation } from "react-i18next";
import type { AppCommand, AppState } from "../../shared/contracts";
import styles from "./GameProblem.module.css";
import { Icon } from "../components/Icon";

type GameProblemProps = {
  state: Extract<AppState, { status: "game-not-found" | "game-outdated" }>;
  error?: string;
  onSend: (command: AppCommand) => void;
};

/** RaceRoom is missing or too old: say what is wrong and how to go on. */
export const GameProblem = ({ state, error, onSend }: GameProblemProps) => {
  const { t } = useTranslation();
  const missing = state.status === "game-not-found";
  const folders = missing ? state.searched : [state.gameFolder];

  return (
    <section className={styles.problem}>
      <h1>{t(missing ? "notFound.title" : "outdated.title")}</h1>
      <p>{t(missing ? "notFound.help" : "outdated.help")}</p>
      <div className="actions">
        {missing && (
          <button
            className="btn btn-primary"
            onClick={() => onSend({ type: "locate-game" })}
          >
            <Icon name="search" />
            {t("locate")}
          </button>
        )}
        <button
          className={`btn ${missing ? "btn-outline-secondary" : "btn-primary"}`}
          onClick={() => onSend({ type: "search-again" })}
        >
          <Icon name="arrow-clockwise" />
          {t("searchAgain")}
        </button>
      </div>
      <p role="alert" className={styles.error}>
        {error}
      </p>
      <h2>{t(missing ? "notFound.searched" : "outdated.folder")}</h2>
      {folders.length > 0 ? (
        <ul className={styles.folders}>
          {folders.map((folder) => (
            <li key={folder}>{folder}</li>
          ))}
        </ul>
      ) : (
        <p>{t("notFound.noSteam")}</p>
      )}
    </section>
  );
};
