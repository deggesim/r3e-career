import { Trans, useTranslation } from "react-i18next";
import { MAX_CONTRACTS } from "../../core/careerEngine";
import { LEVELS, WITHDRAWAL_COST } from "../../core/ladder";
import {
  AI_LEVEL,
  AI_LEVEL_LOCK,
  LOANS,
  MIN_LAYOUTS,
  RENEWAL_TRUST,
  ROOKIE_SEAT_PRICE,
  ROUNDS,
  START_BALANCE,
  START_REPUTATION,
  START_TRUST,
} from "../../core/rules";
import { SESSIONS } from "../../core/series";
import { useMoney } from "../useMoney";
import styles from "./Help.module.css";

/** The chapters of the manual, in order. */
const SECTIONS = [
  "start",
  "offers",
  "level",
  "race",
  "result",
  "trust",
  "money",
  "bank",
  "sponsor",
  "reputation",
  "careers",
  "problems",
] as const;

/** The user manual. Its numbers are those of the rules, so they cannot go out of date. */
export const Help = () => {
  const { t } = useTranslation();
  const money = useMoney();
  const values = {
    layouts: MIN_LAYOUTS,
    seats: MAX_CONTRACTS,
    rounds: ROUNDS,
    practice: SESSIONS.practiceMinutes,
    qualifying: SESSIONS.qualifyingMinutes,
    min: AI_LEVEL.min,
    max: AI_LEVEL.max,
    lock: AI_LEVEL_LOCK,
    startTrust: START_TRUST,
    renewalTrust: RENEWAL_TRUST,
    startBalance: money(START_BALANCE),
    rookiePrice: money(ROOKIE_SEAT_PRICE),
    loans: LOANS.map(({ amount }) => money(amount)).join(", "),
    startReputation: START_REPUTATION,
    level2: LEVELS[2].opensAt,
    level3: LEVELS[3].opensAt,
    level4: LEVELS[4].opensAt,
    level5: LEVELS[5].opensAt,
    withdrawal: WITHDRAWAL_COST,
  };

  return (
    <article className={styles.manual}>
      <h1>{t("help.title")}</h1>
      <p>{t("help.intro")}</p>
      {SECTIONS.map((section) => (
        <section key={section}>
          <h2>{t(`help.${section}.title`)}</h2>
          <p>
            <Trans
              i18nKey={`help.${section}.body`}
              values={values}
              components={{ strong: <strong /> }}
            />
          </p>
        </section>
      ))}
    </article>
  );
};
