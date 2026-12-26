import type { AppCommand, AppState } from "../../shared/contracts";
import { texts } from "../../shared/texts";
import styles from "./GameProblem.module.css";

type GameProblemProps = {
  state: Extract<AppState, { status: "game-not-found" | "game-outdated" }>;
  error?: string;
  onSend: (command: AppCommand) => void;
};

/** RaceRoom is missing or too old: say what is wrong and how to go on. */
export const GameProblem = ({ state, error, onSend }: GameProblemProps) => {
  const missing = state.status === "game-not-found";
  const folders = missing ? state.searched : [state.gameFolder];

  return (
    <section className={styles.problem}>
      <h1>
        {missing
          ? texts.notFound.title
          : texts.outdated.title(state.seriesName)}
      </h1>
      <p>{missing ? texts.notFound.help : texts.outdated.help}</p>
      <div className={styles.actions}>
        {missing && (
          <button
            className="primary"
            onClick={() => onSend({ type: "locate-game" })}
          >
            {texts.locate}
          </button>
        )}
        <button
          className={missing ? undefined : "primary"}
          onClick={() => onSend({ type: "search-again" })}
        >
          {texts.searchAgain}
        </button>
      </div>
      <p role="alert" className={styles.error}>
        {error}
      </p>
      <h2>{missing ? texts.notFound.searched : texts.outdated.folder}</h2>
      {folders.length > 0 ? (
        <ul className={styles.folders}>
          {folders.map((folder) => (
            <li key={folder}>{folder}</li>
          ))}
        </ul>
      ) : (
        <p>{texts.notFound.noSteam}</p>
      )}
    </section>
  );
};
