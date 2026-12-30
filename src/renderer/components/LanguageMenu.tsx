import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../../shared/i18n";
import type { Send } from "../screen";
import { LanguageFlag } from "./LanguageFlag";
import styles from "./LanguageMenu.module.css";

const ID = "languages";

/** A popover of the browser: it closes by itself on Escape and on a click outside. */
export const LanguageMenu = ({ onSend }: { onSend: Send }) => {
  const { t, i18n } = useTranslation();
  const current =
    LANGUAGES.find(({ code }) => code === i18n.language) ?? LANGUAGES[1];

  return (
    <>
      <button
        className={`btn ${styles.toggle}`}
        popoverTarget={ID}
        title={t("language")}
        aria-label={`${t("language")}: ${current.native}`}
      >
        <LanguageFlag code={current.code} />
        <span>{current.native}</span>
      </button>
      <div id={ID} popover="auto" className={styles.menu}>
        {LANGUAGES.map(({ code, native }) => (
          <button
            className="btn"
            key={code}
            lang={code}
            popoverTarget={ID}
            popoverTargetAction="hide"
            aria-current={code === current.code || undefined}
            onClick={() =>
              void onSend({ type: "set-language", language: code })
            }
          >
            <LanguageFlag code={code} />
            {native}
          </button>
        ))}
      </div>
    </>
  );
};
