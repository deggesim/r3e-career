import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  bankStatusOf,
  covers,
  instalmentOf,
  interestOf,
  leftOf,
  payoffOf,
} from "../../core/bank";
import type { Loan } from "../../core/careerYear";
import { balanceOf } from "../../core/championship";
import { LOANS } from "../../core/rules";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Bank.module.css";
import { Facts } from "./Facts";
import { Icon } from "./Icon";

/** Below zero: nothing goes on until one of the three is taken. */
export const LoanPicker = ({
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend">) => {
  const { t } = useTranslation();
  const money = useMoney();
  const balance = balanceOf(career);
  const isTaking = useRef(false);
  // The buttons go away: the open loan takes the focus, but the next race stays in view. The answer
  // to the command can come before the loan is on the page, so this waits for the buttons to leave
  useEffect(
    () => () => {
      if (isTaking.current)
        document.getElementById("bank")?.focus({ preventScroll: true });
    },
    [],
  );
  const take = async (amount: number) => {
    isTaking.current = true;
    isTaking.current = await onSend({ type: "take-loan", amount });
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
            <li key={amount} className="card">
              <Facts
                items={[
                  [t("bank.loan"), money(amount)],
                  [t("bank.interest"), money(interestOf(loan))],
                  [
                    t("bank.instalments"),
                    t("bank.perRace", {
                      count: loan.races,
                      amount: money(instalmentOf({ ...loan, paid: 0 })),
                    }),
                  ],
                  isEnough && [t("bank.after"), money(balance + amount)],
                ]}
              />
              {!isEnough && <p id={reasonId}>{t("bank.tooSmall")}</p>}
              <button
                className="btn btn-outline-secondary"
                disabled={!isEnough}
                aria-describedby={isEnough ? undefined : reasonId}
                onClick={() => void take(amount)}
              >
                <Icon name="cash-coin" />
                {t("bank.take", { amount: money(amount) })}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
};

export const OpenLoan = ({
  loan,
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend"> & { loan: Loan }) => {
  const { t } = useTranslation();
  const money = useMoney();
  const missing = payoffOf(loan) - balanceOf(career);
  const payOff = async () => {
    if (await onSend({ type: "repay-loan" }))
      // This section goes away: the mail is always there
      document.getElementById("mail")?.focus({ preventScroll: true });
  };
  return (
    <section aria-labelledby="bank" className={styles.open}>
      <h2 id="bank" tabIndex={-1}>
        <Icon name="bank" />
        {t("bank.title")}
      </h2>
      <Facts
        items={[
          [t("bank.loan"), money(loan.amount)],
          [t("bank.left"), money(leftOf(loan))],
          [t("bank.instalment"), money(instalmentOf(loan))],
          [t("bank.racesLeft"), loan.races - loan.paid],
        ]}
      />
      <p>{t("bank.rule")}</p>
      {bankStatusOf(career) === undefined && (
        <>
          <p id="payoff">
            {t("bank.payoff", {
              amount: money(payoffOf(loan)),
              saved: money(leftOf(loan) - payoffOf(loan)),
            })}
            {missing > 0 &&
              ` ${t("bank.payoffMissing", { missing: money(missing) })}`}
          </p>
          <button
            className="btn btn-outline-secondary"
            disabled={missing > 0}
            aria-describedby="payoff"
            onClick={() => void payOff()}
          >
            <Icon name="cash-coin" />
            {t("bank.payOff")}
          </button>
        </>
      )}
    </section>
  );
};
