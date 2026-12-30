import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { bankStatusOf } from "../../core/bank";
import type { ScreenProps } from "../screen";
import { Icon } from "./Icon";

/** The end of a year: the last moment to update the cars and tracks that the new offers follow. */
export const NextYear = ({
  state: { career },
  onSend,
  children,
}: Pick<ScreenProps, "state" | "onSend"> & {
  /** Other buttons for the same row. */
  children?: ReactNode;
}) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const start = async () => {
    if (await onSend({ type: "start-next-year" }))
      // The button goes away: the offers screen takes the focus
      void navigate("/contracts", {
        replace: true,
        state: { focusHeading: true },
      });
  };
  const status = bankStatusOf(career);
  if (status)
    return (
      <p>
        <Link to="/">
          {t(status === "bankrupt" ? "bank.bankruptTitle" : "bank.first")}
        </Link>
      </p>
    );
  return (
    <>
      <p>
        {t("home.bought")} <Link to="/garage">{t("home.updateGarage")}</Link>
      </p>
      <div className="actions">
        <button className="btn btn-primary" onClick={() => void start()}>
          <Icon name="skip-forward-fill" />
          {t("home.nextYear", { year: career.year.number + 1 })}
        </button>
        {children}
      </div>
    </>
  );
};
