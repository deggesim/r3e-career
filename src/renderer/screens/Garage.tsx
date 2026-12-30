import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { OwnershipForm } from "../components/OwnershipForm";
import type { ScreenProps } from "../screen";

/** What the player owns, and what a change does to the career. */
export const Garage = (props: ScreenProps) => {
  const { t } = useTranslation();
  return (
    <>
      <Link to="/driver">
        <Icon name="arrow-left" />
        {t("garage.back")}
      </Link>
      <h1>
        <Icon name="car-front" />
        {t("garage.title")}
      </h1>
      <p>{t("garage.added")}</p>
      {props.state.career.year.phase === "offers" && (
        <p>{t("garage.offersOpen")}</p>
      )}
      <p>{t("garage.carRemoved")}</p>
      <p>{t("garage.trackRemoved")}</p>
      <OwnershipForm {...props} />
    </>
  );
};
