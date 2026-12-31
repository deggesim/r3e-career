import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import type { CareerMessage } from "../../core/careerYear";
import type { Letter } from "../../shared/letters";
import { dateText } from "../../shared/texts";
import type { Send } from "../screen";
import styles from "./LetterLink.module.css";

type LetterLinkProps = {
  message: CareerMessage;
  letter: Letter;
  onSend: Send;
};

/** Sender, date and subject. Opening the letter marks it as read. */
export const LetterLink = ({ message, letter, onSend }: LetterLinkProps) => {
  const { t, i18n } = useTranslation();
  const { id, read } = message;
  return (
    <NavLink
      to={`/mail/${id}`}
      className={`${styles.letter} ${read ? "" : styles.unread}`}
      onClick={() => {
        if (!read) void onSend({ type: "mark-read", messageId: id });
      }}
    >
      {!read && <span className="visually-hidden">{t("mail.new")}</span>}
      <span className={styles.from}>{letter.from.name}</span>
      {letter.date && (
        <time dateTime={letter.date} className={styles.date}>
          {dateText(i18n.language, letter.date, "numeric")}
        </time>
      )}
      <span className={styles.subject}>{letter.subject}</span>
    </NavLink>
  );
};
