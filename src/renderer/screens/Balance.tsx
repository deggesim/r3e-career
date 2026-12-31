import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { balanceOf } from "../../core/championship";
import { annualOf, movementsOf, type Movement } from "../../core/ledger";
import { seriesOf } from "../../core/series";
import { dateText } from "../../shared/texts";
import { Bank } from "../components/Bank";
import { Facts } from "../components/Facts";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import ownStyles from "./Balance.module.css";
import styles from "./Season.module.css";
import { Icon } from "../components/Icon";

/** The bank, and every movement of money, one by one or summed up year by year. */
export const Balance = ({ state, onSend }: ScreenProps) => {
  const { career } = state;
  const { t, i18n } = useTranslation();
  const from = (useLocation().state as string | null) ?? "/driver";
  const money = useMoney();
  const [isAnnual, setIsAnnual] = useState(false);
  const movements = movementsOf(career);

  const detailOf = ({ seriesId, round }: Movement) =>
    [
      seriesId && seriesOf(seriesId).name,
      round !== undefined && `${t("season.round")} ${round + 1}`,
    ]
      .filter(Boolean)
      .join(" · ");

  const amountCell = (amount: number) => (
    <td className={ownStyles.amount}>{money(amount, true)}</td>
  );

  return (
    <>
      <Link to={from}>
        <Icon name="arrow-left" />
        {t("ledger.back")}
      </Link>
      <h1>
        <Icon name="receipt" />
        {t("ledger.title")}
      </h1>
      <Facts items={[[t("money.balance"), money(balanceOf(career))]]} />
      <Bank state={state} onSend={onSend} />
      <label className={ownStyles.toggle}>
        <input
          type="checkbox"
          checked={isAnnual}
          onChange={(event) => setIsAnnual(event.target.checked)}
        />
        {t("ledger.byYear")}
      </label>
      {isAnnual ? (
        annualOf(movements).map(({ year, lines, total }) => (
          <section key={year} className={styles.block}>
            <h2>{year}</h2>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("ledger.reason")}</th>
                  <th scope="col" className={ownStyles.amount}>
                    {t("ledger.amount")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {lines.map(({ kind, amount }) => (
                  <tr key={kind}>
                    <td>{t(`ledger.kinds.${kind}`)}</td>
                    {amountCell(amount)}
                  </tr>
                ))}
              </tbody>
              <tfoot className={ownStyles.total}>
                <tr>
                  <th scope="row">{t("ledger.total")}</th>
                  {amountCell(total)}
                </tr>
              </tfoot>
            </table>
          </section>
        ))
      ) : (
        <table className={`table ${styles.block}`}>
          <thead>
            <tr>
              <th scope="col">{t("season.date")}</th>
              <th scope="col">{t("ledger.reason")}</th>
              <th scope="col" className={ownStyles.amount}>
                {t("ledger.amount")}
              </th>
            </tr>
          </thead>
          <tbody>
            {movements.map((movement, index) => (
              <tr key={index}>
                <td className={styles.whole}>
                  {dateText(i18n.language, movement.date, "numeric")}
                </td>
                <td>
                  {t(`ledger.kinds.${movement.kind}`)}
                  <span className={ownStyles.detail}>{detailOf(movement)}</span>
                </td>
                {amountCell(movement.amount)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};
