import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AppState } from "../../shared/contracts";
import type { Send } from "../screen";
import { Icon } from "./Icon";
import styles from "./UpdateDialog.module.css";

type UpdateDialogProps = {
  update: NonNullable<AppState["update"]>;
  onSend: Send;
  /** Put off by the player, or failed. */
  onClose: () => void;
};

/** Offers the new version, then shows its download. The app closes by itself at the end. */
export const UpdateDialog = ({
  update: { version, percent = 0 },
  onSend,
  onClose,
}: UpdateDialogProps) => {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  // Closed through the browser, which gives the focus back to the button that opened it
  const close = () => dialog.current?.close();

  const install = async () => {
    setIsInstalling(true);
    if (!(await onSend({ type: "install-update" }))) close();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="update-title"
      closedby={isInstalling ? "none" : "closerequest"}
      onClose={onClose}
    >
      <h2 id="update-title">
        {t(isInstalling ? "update.downloading" : "update.title")}
      </h2>
      {isInstalling ? (
        <>
          <progress max={100} value={percent} aria-labelledby="update-title" />
          <p>{t("update.progress", { percent: Math.round(percent) })}</p>
        </>
      ) : (
        <>
          <p>{t("update.body", { version })}</p>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => void install()}>
              <Icon name="download" />
              {t("update.install")}
            </button>
            <button className="btn btn-outline-secondary" onClick={close}>
              <Icon name="clock-history" />
              {t("update.later")}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
};
