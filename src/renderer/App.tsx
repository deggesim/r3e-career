import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Route, Routes, useLocation } from "react-router";
import type { CareerCatalog } from "../core/catalog";
import type { AppState } from "../shared/contracts";
import styles from "./App.module.css";
import { CareerList } from "./components/CareerList";
import { KofiButton } from "./components/KofiButton";
import { TitleBar } from "./components/TitleBar";
import { UpdateDialog } from "./components/UpdateDialog";
import type { Send } from "./screen";
import { Balance } from "./screens/Balance";
import { Careers } from "./screens/Careers";
import { Contracts } from "./screens/Contracts";
import { Driver } from "./screens/Driver";
import { Garage } from "./screens/Garage";
import { GameProblem } from "./screens/GameProblem";
import { Help } from "./screens/Help";
import { Home } from "./screens/Home";
import { Mail } from "./screens/Mail";
import { NewCareer } from "./screens/NewCareer";
import { Race } from "./screens/Race";
import { Season } from "./screens/Season";

export const App = () => {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState<string>();
  /** What the last command did, when the screen does not show it. */
  const [done, setDone] = useState<string>();
  const [isUpdateOpen, setIsUpdateOpen] = useState(true);
  const { key, pathname } = useLocation();
  const content = useRef<HTMLDivElement>(null);

  // An error, like what was done, belongs to the screen where it happened
  const [errorScreen, setErrorScreen] = useState(key);
  if (errorScreen !== key) {
    setErrorScreen(key);
    setError(undefined);
    setDone(undefined);
  }

  useEffect(() => {
    // scrollTo returns a promise in this Chromium: React would take it for a cleanup
    content.current?.scrollTo(0, 0);
  }, [key]);

  useEffect(() => {
    const show = (next: AppState) => {
      void i18n.changeLanguage(next.language);
      document.documentElement.lang = next.language;
      setState(next);
    };
    void window.app.getState().then(show);
    return window.app.onState(show);
  }, [i18n]);

  const version =
    state && "catalogVersion" in state ? state.catalogVersion : undefined;
  const [loaded, setLoaded] = useState<{
    version: number;
    catalog: CareerCatalog;
  }>();
  useEffect(() => {
    if (version === undefined) return;
    let isCurrent = true;
    void window.app.getCatalog().then((catalog) => {
      if (isCurrent && catalog) setLoaded({ version, catalog });
    });
    return () => {
      isCurrent = false;
    };
  }, [version]);
  const catalog =
    version !== undefined && loaded?.version === version
      ? loaded.catalog
      : undefined;

  // A second click on a button whose command is still at work does nothing. A new state ends the
  // wait too: Race is answered only when the game is open, and can be cancelled before
  const pending = useRef(new Set<string>());
  useEffect(() => pending.current.clear(), [state]);

  const send: Send = async (command) => {
    const key = JSON.stringify(command);
    if (pending.current.has(key)) return false;
    pending.current.add(key);
    setError(undefined);
    setDone(undefined);
    try {
      const result = await window.app.send(command);
      if (result.ok) setDone(result.message);
      else setError(result.message);
      return result.ok;
    } finally {
      pending.current.delete(key);
    }
  };

  const ready = state?.status === "ready" ? state : undefined;
  const problems = [ready?.saveError, error].filter(Boolean);

  return (
    <div className={styles.frame}>
      <TitleBar
        hasCareer={ready !== undefined}
        unread={ready?.career.messages.filter(({ read }) => !read).length ?? 0}
        newVersion={state?.update?.version}
        onUpdate={() => setIsUpdateOpen(true)}
        onSend={send}
      />
      {state?.update && isUpdateOpen && (
        <UpdateDialog
          update={state.update}
          onSend={send}
          onClose={() => setIsUpdateOpen(false)}
        />
      )}
      <div ref={content} className={styles.content}>
        <main className={styles.main}>
          {pathname === "/help" ? (
            <Help />
          ) : (
            <>
              {(!state || (version !== undefined && !catalog)) && (
                <p>{t("loading")}</p>
              )}
              {(state?.status === "game-not-found" ||
                state?.status === "game-outdated") && (
                <GameProblem
                  state={state}
                  error={error}
                  onSend={(command) => void send(command)}
                />
              )}
              {(ready || state?.status === "no-career") &&
                problems.length > 0 && (
                  <p role="alert" className={styles.alert}>
                    {problems.join(" ")}
                  </p>
                )}
              {done && (
                <p role="status" className={`notice ${styles.done}`}>
                  {done}
                </p>
              )}
              {state?.status === "no-career" && catalog && (
                <>
                  <NewCareer
                    catalog={catalog}
                    ownedImport={state.ownedImport}
                    onSend={send}
                  />
                  <section className={styles.careers} aria-labelledby="careers">
                    <h2 id="careers">{t("careers.title")}</h2>
                    <CareerList careers={state.careers} onSend={send} />
                  </section>
                </>
              )}
              {ready && catalog && (
                <Routes>
                  <Route
                    index
                    element={
                      <>
                        {ready.fromBackup && (
                          <p className="notice">{t("fromBackup")}</p>
                        )}
                        <Home state={ready} catalog={catalog} onSend={send} />
                      </>
                    }
                  />
                  <Route
                    path="season/:year?/:seriesId?"
                    element={<Season state={ready} catalog={catalog} />}
                  />
                  <Route
                    path="season/:year/:seriesId/race/:round"
                    element={<Race state={ready} catalog={catalog} />}
                  />
                  <Route
                    path="contracts"
                    element={
                      <Contracts
                        state={ready}
                        catalog={catalog}
                        onSend={send}
                      />
                    }
                  />
                  <Route
                    path="mail/:id?"
                    element={
                      <Mail state={ready} catalog={catalog} onSend={send} />
                    }
                  />
                  <Route
                    path="driver"
                    element={
                      <Driver state={ready} catalog={catalog} onSend={send} />
                    }
                  />
                  <Route
                    path="balance"
                    element={
                      <Balance state={ready} catalog={catalog} onSend={send} />
                    }
                  />
                  <Route
                    path="careers"
                    element={
                      <Careers
                        state={ready}
                        careers={state?.careers ?? []}
                        onSend={send}
                      />
                    }
                  />
                  <Route
                    path="garage"
                    element={
                      <Garage state={ready} catalog={catalog} onSend={send} />
                    }
                  />
                  <Route
                    path="new-career"
                    element={
                      <NewCareer
                        catalog={catalog}
                        current={ready.career}
                        ownedImport={state?.ownedImport}
                        onSend={send}
                      />
                    }
                  />
                </Routes>
              )}
            </>
          )}
        </main>
        <footer className={styles.footer}>
          <span>{t("disclaimer")}</span>
          <div className={styles.footerEnd}>
            <KofiButton />
            <span>v{__APP_VERSION__}</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
