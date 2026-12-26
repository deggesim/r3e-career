import { useEffect, useState } from "react";
import type { AppCommand, AppState } from "../shared/contracts";
import { texts } from "../shared/texts";
import styles from "./App.module.css";
import { EntryList } from "./screens/EntryList";
import { GameProblem } from "./screens/GameProblem";

export const App = () => {
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    void window.app.getState().then(setState);
    return window.app.onState(setState);
  }, []);

  const send = async (command: AppCommand) => {
    const result = await window.app.send(command);
    setError(result.ok ? undefined : result.message);
  };

  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <span className={styles.flag} aria-hidden="true" />
        <span className={styles.name}>{texts.appName}</span>
      </header>
      <main className={styles.main}>
        {!state && <p>{texts.loading}</p>}
        {(state?.status === "game-not-found" ||
          state?.status === "game-outdated") && (
          <GameProblem state={state} error={error} onSend={send} />
        )}
        {state?.status === "no-career" && <EntryList catalog={state.catalog} />}
        {state?.status === "ready" && (
          <p>
            {texts.ready(state.career.driverName, state.career.season.number)}
          </p>
        )}
      </main>
      <footer className={styles.footer}>{texts.disclaimer}</footer>
    </div>
  );
};
