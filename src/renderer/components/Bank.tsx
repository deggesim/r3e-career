import { useEffect, useRef, useState } from "react";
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
import { ConfirmDialog } from "./ConfirmDialog";
import { Facts } from "./Facts";
import { Icon } from "./Icon";

const LoanList = ({
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend">) => {
  const { t } = useTranslation();
  const money = useMoney();
  const balance = balanceOf(career);
  const isTaking = useRef(false);
  const [asked, setAsked] = useState<Loan["amount"]>();
  const askedLoan = LOANS.find(({ amount }) => amount === asked);
  // The buttons go away: the focus goes to the open loan, or to the next thing to do when they were
  // the whole step. The answer to the command can come before the loan is on the page, so this waits
  // for the buttons to leave
  useEffect(
    () => () => {
      if (!isTaking.current) return;
      const target =
        document.getElementById("bank") ?? document.querySelector("h1");
      if (!target) return;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    },
    [],
  );
  const take = async (amount: number) => {
    isTaking.current = true;
    isTaking.current = await onSend({ type: "take-loan", amount });
  };
  return (
    <>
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
                // The offers around it are a form
                type="button"
                className="btn btn-outline-secondary"
                disabled={!isEnough}
                aria-describedby={isEnough ? undefined : reasonId}
                onClick={() => setAsked(amount)}
              >
                <Icon name="cash-coin" />
                {t("bank.take", { amount: money(amount) })}
              </button>
            </li>
          );
        })}
      </ul>
      {askedLoan && (
        <ConfirmDialog
          title={t("bank.confirmTitle", { amount: money(askedLoan.amount) })}
          confirm={t("bank.take", { amount: money(askedLoan.amount) })}
          icon="cash-coin"
          onConfirm={() => void take(askedLoan.amount)}
          onClose={() => setAsked(undefined)}
        >
          <Facts
            items={[
              [t("bank.interest"), money(interestOf(askedLoan))],
              [
                t("bank.instalments"),
                t("bank.perRace", {
                  count: askedLoan.races,
                  amount: money(instalmentOf({ ...askedLoan, paid: 0 })),
                }),
              ],
            ]}
          />
          <p>{t("bank.rule")}</p>
        </ConfirmDialog>
      )}
    </>
  );
};

/** Below zero: nothing goes on until one of the three is taken. */
export const LoanPicker = (props: Pick<ScreenProps, "state" | "onSend">) => {
  const { t } = useTranslation();
  const money = useMoney();
  const missing = money(-balanceOf(props.state.career));
  return (
    <>
      <h1>{t("bank.neededTitle")}</h1>
      <p>{t("bank.needed", { missing })}</p>
      <LoanList {...props} />
    </>
  );
};

const OpenLoan = ({
  loan,
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend"> & { loan: Loan }) => {
  const { t } = useTranslation();
  const money = useMoney();
  const missing = payoffOf(loan) - balanceOf(career);
  const payOff = async () => {
    if (await onSend({ type: "repay-loan" }))
      // The button goes away, the heading of the bank stays
      document.getElementById("bank")?.focus({ preventScroll: true });
  };
  return (
    <>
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
            type="button"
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
    </>
  );
};

/** The open loan, or a new one for who wants more money. */
export const Bank = (props: Pick<ScreenProps, "state" | "onSend">) => {
  const { t } = useTranslation();
  const { career } = props.state;
  // Below zero without a loan, Home has the picker or the end of the career
  if (!career.loan && bankStatusOf(career)) return null;
  return (
    <section aria-labelledby="bank" className={styles.bank}>
      <h2 id="bank" tabIndex={-1}>
        <Icon name="bank" />
        {t("bank.title")}
      </h2>
      {career.loan ? (
        <OpenLoan loan={career.loan} {...props} />
      ) : (
        <details>
          <summary>{t("bank.ask")}</summary>
          <LoanList {...props} />
        </details>
      )}
    </section>
  );
};
