import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import {
  MAX_CAREER_NAME,
  type AppState,
  type CareerEntry,
} from "../../shared/contracts";
import type { Send } from "../screen";
import styles from "./CareerList.module.css";
import { Icon } from "./Icon";

type CareerRowProps = {
  career: CareerEntry;
  isLocked: boolean;
  onSend: Send;
  onDeleted: () => void;
};

const CareerRow = ({ career, isLocked, onSend, onDeleted }: CareerRowProps) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState<"show" | "rename" | "delete">("show");
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const { id, isOpen } = career;
  const saved = "problem" in career ? undefined : career;
  // The folder starts with the date
  const title =
    saved?.name ??
    saved?.driverName ??
    t("careers.unnamed", { id: id.slice(0, 10) });
  const titleId = `career-${id}`;

  /** The pressed button goes away: the focus goes to what takes its place. */
  const go = (next: typeof step) => {
    const back = step === "delete" ? deleteButton : renameButton;
    flushSync(() => setStep(next));
    ({ show: back, rename: input, delete: question })[next].current?.focus();
  };
  const open = async () => {
    if (await onSend({ type: "open-career", id })) void navigate("/");
  };
  const rename = async (event: FormEvent) => {
    event.preventDefault();
    if (await onSend({ type: "rename-career", id, name })) go("show");
  };
  const remove = async () => {
    if (await onSend({ type: "delete-career", id })) onDeleted();
  };
  const named = (action: string) => `${action}: ${title}`;

  return (
    <li aria-labelledby={titleId} aria-current={isOpen}>
      <div>
        <h2 id={titleId}>{title}</h2>
        {saved ? (
          <p>
            {saved.name && `${saved.driverName} · `}
            {t("careers.details", {
              year: saved.year,
              reputation: saved.reputation,
              date: new Intl.DateTimeFormat(
                i18n.language === "en" ? "en-GB" : i18n.language,
                { dateStyle: "long" },
              ).format(new Date(saved.createdAt)),
            })}
            {saved.isBankrupt && ` · ${t("bank.bankruptTitle")}`}
          </p>
        ) : (
          "problem" in career && (
            <p>{t(`careers.problems.${career.problem}`)}</p>
          )
        )}
      </div>
      {step === "show" && (
        <div className={styles.buttons}>
          {isOpen && <span>{t("careers.isOpen")}</span>}
          {saved && !isOpen && (
            <button
              className="btn btn-outline-secondary"
              aria-label={named(t("careers.open"))}
              disabled={isLocked}
              onClick={() => void open()}
            >
              <Icon name="folder2-open" />
              {t("careers.open")}
            </button>
          )}
          {saved && (
            <button
              className="btn btn-outline-secondary"
              ref={renameButton}
              aria-label={named(t("careers.rename"))}
              onClick={() => {
                setName(saved.name ?? "");
                go("rename");
              }}
            >
              <Icon name="pencil" />
              {t("careers.rename")}
            </button>
          )}
          {!isOpen && (
            <button
              className="btn btn-outline-secondary"
              ref={deleteButton}
              aria-label={named(t("careers.delete"))}
              onClick={() => go("delete")}
            >
              <Icon name="trash3" />
              {t("careers.delete")}
            </button>
          )}
        </div>
      )}
      {step === "rename" && (
        <form className={styles.wide} onSubmit={(event) => void rename(event)}>
          <label htmlFor={`name-${id}`}>{t("careers.name")}</label>
          <div className={styles.buttons}>
            <input
              className="form-control"
              ref={input}
              id={`name-${id}`}
              maxLength={MAX_CAREER_NAME}
              value={name}
              aria-describedby={`help-${id}`}
              onChange={(event) => setName(event.target.value)}
            />
            <button className="btn btn-primary">
              <Icon name="floppy" />
              {t("careers.save")}
            </button>
            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={() => go("show")}
            >
              <Icon name="x-lg" />
              {t("careers.cancel")}
            </button>
          </div>
          <p id={`help-${id}`}>{t("careers.nameHelp")}</p>
        </form>
      )}
      {step === "delete" && (
        <div
          ref={question}
          role="group"
          aria-labelledby={`question-${id}`}
          tabIndex={-1}
          className={`notice ${styles.wide}`}
        >
          <h3 id={`question-${id}`}>
            {t("careers.deleteTitle", { career: title })}
          </h3>
          <p>{t("careers.deleteBody")}</p>
          <div className="actions">
            <button
              className="btn btn-outline-secondary"
              onClick={() => void remove()}
            >
              <Icon name="trash3" />
              {t("careers.delete")}
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() => go("show")}
            >
              <Icon name="x-lg" />
              {t("careers.cancel")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
};

type CareerListProps = {
  careers: AppState["careers"];
  /** The open career cannot be left now. */
  isLocked?: boolean;
  onSend: Send;
};

/** All the careers, with what can be done with each, and the way in and out of a file. */
export const CareerList = ({
  careers,
  isLocked = false,
  onSend,
}: CareerListProps) => {
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);
  return (
    <div ref={list} tabIndex={-1}>
      {careers.length > 0 && (
        <ul className={styles.careers}>
          {careers.map((career) => (
            <CareerRow
              key={career.id}
              career={career}
              isLocked={isLocked}
              onSend={onSend}
              onDeleted={() => list.current?.focus()}
            />
          ))}
        </ul>
      )}
      <p>{t("careers.help")}</p>
      <div className="actions">
        {careers.some((career) => !("problem" in career)) && (
          <button
            className="btn btn-outline-secondary"
            onClick={() => void onSend({ type: "export-careers" })}
          >
            <Icon name="upload" />
            {t("careers.export")}
          </button>
        )}
        <button
          className="btn btn-outline-secondary"
          onClick={() => void onSend({ type: "import-careers" })}
        >
          <Icon name="box-arrow-in-down" />
          {t("careers.import")}
        </button>
      </div>
    </div>
  );
};
