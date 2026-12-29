import { useTranslation } from "react-i18next";
import { covers, interestOf } from "../../core/bank";
import type { Loan } from "../../core/careerYear";
import { balanceOf } from "../../core/championship";
import { LOANS } from "../../core/rules";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Bank.module.css";
import { Facts } from "./Facts";

/** Below zero: nothing goes on until one of the three is taken. */
export const LoanPicker = ({
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend">) => {
  const { t } = useTranslation();
  const money = useMoney();
  const balance = balanceOf(career);
  const take = async (amount: number) => {
    if (await onSend({ type: "take-loan", amount }))
      // The button goes away: the open loan takes the focus, but the next race stays in view
      document.getElementById("bank")?.focus({ preventScroll: true });
  };
  return (
    <>
      <h1>{t("bank.neededTitle")}</h1>
      <p>{t("bank.needed", { missing: money(-balance) })}</p>
      <p>{t("bank.rule")}</p>
      <ul className={styles.loans}>
        {LOANS.map((loan) => {
          const { amount } = loan;
          const isEnough = covers(loan, balance);
          const reasonId = `loan-${amount}`;
          return (
            <li key={amount}>
              <Facts
                items={[
                  [t("bank.loan"), money(amount)],
                  [t("bank.interest"), money(interestOf(loan))],
                  isEnough && [t("bank.after"), money(balance + amount)],
                ]}
              />
              {!isEnough && <p id={reasonId}>{t("bank.tooSmall")}</p>}
              <button
                disabled={!isEnough}
                aria-describedby={isEnough ? undefined : reasonId}
                onClick={() => void take(amount)}
              >
                {t("bank.take", { amount: money(amount) })}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
};

export const OpenLoan = ({ loan }: { loan: Loan }) => {
  const { t } = useTranslation();
  const money = useMoney();
  return (
    <section aria-labelledby="bank" className={styles.open}>
      <h2 id="bank" tabIndex={-1}>
        {t("bank.title")}
      </h2>
      <Facts
        items={[
          [t("bank.loan"), money(loan.amount)],
          [t("bank.interest"), money(interestOf(loan))],
        ]}
      />
      <p>{t("bank.rule")}</p>
    </section>
  );
};
