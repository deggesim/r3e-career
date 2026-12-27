import { useEffect, useState } from "react";
import type { AppState } from "../shared/contracts";
import { texts } from "../shared/texts";
import styles from "./App.module.css";
import { MENU, type Screen, type Send } from "./screen";
import { Contracts } from "./screens/Contracts";
import { Driver } from "./screens/Driver";
import { GameProblem } from "./screens/GameProblem";
import { Home } from "./screens/Home";
import { NewCareer } from "./screens/NewCareer";
import { Season } from "./screens/Season";

export const App = () => {
  const [state, setState] = useState<AppState>();
  const [screen, setScreen] = useState<Screen>("home");
  const [error, setError] = useState<string>();

  useEffect(() => {
    void window.app.getState().then(setState);
    return window.app.onState(setState);
  }, []);

  const send: Send = async (command) => {
    setError(undefined);
    const result = await window.app.send(command);
    if (!result.ok) setError(result.message);
    return result.ok;
  };

  const open = (next: Screen) => {
    setError(undefined);
    setScreen(next);
    window.scrollTo(0, 0);
  };

  const ready = state?.status === "ready" ? state : undefined;
  const problems = [ready?.saveError, error].filter(Boolean);

  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <span className={styles.flag} aria-hidden="true" />
        <span className={styles.name}>{texts.appName}</span>
        {ready && (
          <nav className={styles.menu} aria-label={texts.screens.label}>
            {MENU.map((item) => (
              <button
                key={item}
                aria-current={item === screen ? "page" : undefined}
                onClick={() => open(item)}
              >
                {texts.screens[item]}
              </button>
            ))}
          </nav>
        )}
      </header>
      <main className={styles.main}>
        {!state && <p>{texts.loading}</p>}
        {(state?.status === "game-not-found" ||
          state?.status === "game-outdated") && (
          <GameProblem
            state={state}
            error={error}
            onSend={(command) => void send(command)}
          />
        )}
        {(ready || state?.status === "no-career") && problems.length > 0 && (
          <p role="alert" className={styles.alert}>
            {problems.join(" ")}
          </p>
        )}
        {state?.status === "no-career" && (
          <NewCareer
            catalog={state.catalog}
            problem={state.problem}
            onSend={send}
            onOpen={open}
          />
        )}
        {ready?.fromBackup && screen === "home" && (
          <p className="notice">{texts.fromBackup}</p>
        )}
        {ready && screen === "home" && (
          <Home state={ready} onSend={send} onOpen={open} />
        )}
        {ready && screen === "season" && <Season state={ready} />}
        {ready && screen === "contracts" && (
          <Contracts state={ready} onSend={send} onOpen={open} />
        )}
        {ready && screen === "driver" && (
          <Driver state={ready} onSend={send} onOpen={open} />
        )}
        {ready && screen === "new-career" && (
          <NewCareer
            catalog={ready.catalog}
            current={ready.career}
            onSend={send}
            onOpen={open}
          />
        )}
      </main>
      <footer className={styles.footer}>{texts.disclaimer}</footer>
    </div>
  );
};
