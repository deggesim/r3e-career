import { useTranslation } from "react-i18next";
import type { AppCommand, AppState } from "../../shared/contracts";
import styles from "./GameProblem.module.css";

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
      <h1>
        {missing
          ? t("notFound.title")
          : t("outdated.title", { series: state.seriesName })}
      </h1>
      <p>{t(missing ? "notFound.help" : "outdated.help")}</p>
      <div className="actions">
        {missing && (
          <button
            className="primary"
            onClick={() => onSend({ type: "locate-game" })}
          >
            {t("locate")}
          </button>
        )}
        <button
          className={missing ? undefined : "primary"}
          onClick={() => onSend({ type: "search-again" })}
        >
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
