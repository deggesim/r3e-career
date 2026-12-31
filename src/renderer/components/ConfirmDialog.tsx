import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import styles from "./Dialog.module.css";
import { Icon, type IconName } from "./Icon";

type ConfirmDialogProps = {
  title: string;
  confirm: string;
  icon: IconName;
  /** The word for no, if not the usual one. */
  cancel?: string;
  onConfirm: () => void;
  /** Closed, whatever the answer. */
  onClose: () => void;
  children: ReactNode;
};

/** Asks before an action that weighs on the career. Its buttons never submit the form around it. */
export const ConfirmDialog = ({
  title,
  confirm,
  icon,
  cancel,
  onConfirm,
  onClose,
  children,
}: ConfirmDialogProps) => {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);

  const no = useRef<HTMLButtonElement>(null);

  // The focus starts on the no: Enter twice must not say yes
  useEffect(() => {
    dialog.current?.showModal();
    no.current?.focus();
  }, []);

  // Closed through the browser, which gives the focus back before the action moves it elsewhere
  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="confirm-title"
      onClose={onClose}
    >
      <h2 id="confirm-title">{title}</h2>
      {children}
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            close();
            onConfirm();
          }}
        >
          <Icon name={icon} />
          {confirm}
        </button>
        <button
          type="button"
          ref={no}
          className="btn btn-outline-secondary"
          onClick={close}
        >
          <Icon name="arrow-return-left" />
          {cancel ?? t("careers.cancel")}
        </button>
      </div>
    </dialog>
  );
};
