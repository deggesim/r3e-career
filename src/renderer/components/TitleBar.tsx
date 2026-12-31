import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import type { Send } from "../screen";
import { Icon } from "./Icon";
import { LanguageMenu } from "./LanguageMenu";
import styles from "./TitleBar.module.css";

/** The screens in the menu, in order. */
const MENU = [
  ["/", "home", "house-door"],
  ["/season", "season", "calendar3"],
  ["/contracts", "contracts", "file-earmark-text"],
  ["/mail", "mail", "envelope"],
  ["/driver", "driver", "person-vcard"],
  ["/careers", "careers", "folder2"],
  ["/help", "help", "question-circle"],
] as const;

type TitleBarProps = {
  /** Without a career the menu has only Home and Help. */
  hasCareer: boolean;
  /** Letters. */
  unread: number;
  /** Of the app, when there is one to install. */
  newVersion?: string;
  onUpdate: () => void;
  onSend: Send;
};

/** Replaces the title bar of Windows: drag area, menu, language and window buttons. */
export const TitleBar = ({
  hasCareer,
  unread,
  newVersion,
  onUpdate,
  onSend,
}: TitleBarProps) => {
  const { t } = useTranslation();
  const controls = [
    ["minimize", window.app.minimizeWindow, "M0 5.5h10"],
    ["maximize", window.app.toggleMaximizeWindow, "M.5.5h9v9h-9z"],
    ["close", window.app.closeWindow, "M0 0l10 10M10 0L0 10"],
  ] as const;

  return (
    <header className={styles.bar}>
      <span className={styles.flag} aria-hidden="true" />
      <span className={styles.name}>{t("appName")}</span>
      <nav className={styles.menu} aria-label={t("screens.label")}>
        {MENU.filter(
          ([path]) => hasCareer || path === "/" || path === "/help",
        ).map(([path, screen, icon]) => (
          <NavLink
            key={screen}
            to={path}
            end={path === "/"}
            aria-label={
              screen === "mail" && unread > 0
                ? `${t("screens.mail")}, ${t("mail.unread", { count: unread })}`
                : undefined
            }
          >
            <Icon name={icon} />
            {t(`screens.${screen}`)}
            {screen === "mail" && unread > 0 && (
              <span className={styles.unread}>{unread}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className={styles.controls}>
        {newVersion && (
          <button
            className={`btn ${styles.update}`}
            title={t("update.available", { version: newVersion })}
            onClick={onUpdate}
          >
            <Icon name="arrow-up-circle" />
            {t("update.open")}
          </button>
        )}
        <LanguageMenu onSend={onSend} />
        {controls.map(([name, run, shape]) => (
          <button
            key={name}
            className={`btn ${styles.control} ${name === "close" ? styles.close : ""}`}
            title={t(`window.${name}`)}
            aria-label={t(`window.${name}`)}
            onClick={run}
          >
            <svg width="10" height="10" aria-hidden="true">
              <path d={shape} fill="none" stroke="currentColor" />
            </svg>
          </button>
        ))}
      </div>
    </header>
  );
};
