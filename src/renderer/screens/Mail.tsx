import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { seriesOf } from "../../core/series";
import type { CareerMessage } from "../../core/careerYear";
import type { Letter } from "../../shared/letters";
import { dateText } from "../../shared/texts";
import { Icon } from "../components/Icon";
import { LetterLink } from "../components/LetterLink";
import { Picture } from "../components/Picture";
import { SponsorLogo } from "../components/SponsorName";
import type { ScreenProps } from "../screen";
import { useLetters } from "../useLetters";
import styles from "./Mail.module.css";

const LetterSheet = ({
  message: { id, seriesId },
  letter,
}: {
  message: CareerMessage;
  letter: Letter;
}) => {
  const { t, i18n } = useTranslation();
  const title = useRef<HTMLHeadingElement>(null);
  // The page has already gone back to its top
  useEffect(() => title.current?.focus({ preventScroll: true }), [id]);
  const { from, subject, date, greeting, paragraphs, signature } = letter;
  return (
    <article className={styles.sheet} aria-labelledby="subject">
      <header className={styles.header}>
        {from.kind === "sponsor" && <SponsorLogo id={from.brand.id} isLarge />}
        {from.kind === "team" && (
          <Picture id={from.liveryId} kind="car" isLarge />
        )}
        <div>
          <p className={styles.from}>
            {from.name}
            {from.kind === "sponsor" &&
              ` · ${t(`sponsor.trades.${from.brand.trade}`)}`}
          </p>
          <h2 id="subject" ref={title} tabIndex={-1}>
            {subject}
          </h2>
          <p className={styles.date}>
            {[
              date && dateText(i18n.language, date, "long"),
              seriesId && seriesOf(seriesId).name,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </header>
      <p>{greeting}</p>
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <p className={styles.signature}>{signature}</p>
    </article>
  );
};

/** The letters on the left, the open one on the right. */
export const Mail = (props: ScreenProps) => {
  const { t } = useTranslation();
  const { id } = useParams();
  const lettersOf = useLetters(props);
  const { messages, year } = props.state.career;
  const [isPastShown, setIsPastShown] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Past years leave the list once read, but not under the eyes of who is reading
  const shown = messages.filter(
    (message) =>
      isPastShown ||
      !message.read ||
      message.year === year.number ||
      message.id === id,
  );
  const letters = lettersOf(shown);
  const open = letters.find(({ message }) => message.id === id);
  const past = messages.length - shown.length;

  // Each of these buttons goes away once pressed: the focus moves to something that stays
  const markAllRead = async () => {
    if (await props.onSend({ type: "mark-all-read" })) title.current?.focus();
  };
  const showPast = () => {
    const before = new Set(shown);
    flushSync(() => setIsPastShown(true));
    const first = messages
      .toReversed()
      .findIndex((message) => !before.has(message));
    list.current?.querySelectorAll("a")[first]?.focus();
  };

  return (
    <>
      <h1 ref={title} tabIndex={-1}>
        {t("mail.title")}
      </h1>
      {messages.some(({ read }) => !read) && (
        <div className={styles.actions}>
          <button
            className="btn btn-outline-secondary"
            onClick={() => void markAllRead()}
          >
            <Icon name="check2-all" />
            {t("mail.markAllRead")}
          </button>
        </div>
      )}
      <div className={styles.desk}>
        <nav aria-label={t("mail.letters")}>
          {letters.length === 0 && <p>{t("mail.empty")}</p>}
          <ul className={styles.list} ref={list}>
            {letters.map(({ message, letter }) => (
              <li key={message.id}>
                <LetterLink
                  message={message}
                  letter={letter}
                  onSend={props.onSend}
                />
              </li>
            ))}
          </ul>
          {past > 0 && (
            <button
              className={`btn btn-outline-secondary ${styles.past}`}
              onClick={showPast}
            >
              <Icon name="chevron-down" />
              {t("mail.past", { total: past })}
            </button>
          )}
        </nav>
        {open ? <LetterSheet {...open} /> : <p>{t("mail.choose")}</p>}
      </div>
    </>
  );
};
