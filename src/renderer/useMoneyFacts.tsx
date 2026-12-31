import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { leftOf } from "../core/bank";
import type { Career } from "../core/careerYear";
import { balanceOf } from "../core/championship";
import type { Facts } from "./components/Facts";
import { Icon } from "./components/Icon";
import { useMoney } from "./useMoney";
import styles from "./useMoneyFacts.module.css";

/** The balance with the way to the balance sheet, and what is left to give back to the bank. */
export const useMoneyFacts = (
  career: Career,
): Parameters<typeof Facts>[0]["items"] => {
  const { t } = useTranslation();
  const money = useMoney();
  // The balance sheet goes back to where it was opened from
  const { pathname } = useLocation();
  return [
    [
      t("money.balance"),
      <>
        <span>{money(balanceOf(career))}</span>{" "}
        <Link to="/balance" state={pathname} className={styles.ledger}>
          <Icon name="receipt" />
          {t("ledger.title")}
        </Link>
      </>,
    ],
    career.loan !== undefined && [t("bank.left"), money(leftOf(career.loan))],
  ];
};
