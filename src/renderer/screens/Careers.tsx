import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { nextRaceOf } from "../../core/championship";
import type { AppState, ReadyState } from "../../shared/contracts";
import { CareerList } from "../components/CareerList";
import type { Send } from "../screen";
import { Icon } from "../components/Icon";

type CareersProps = {
  state: ReadyState;
  careers: AppState["careers"];
  onSend: Send;
};

export const Careers = ({ state, careers, onSend }: CareersProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isWaiting =
    nextRaceOf(state.career.year)?.round.status === "awaiting-result";
  return (
    <>
      <h1>{t("careers.title")}</h1>
      {isWaiting && <p className="notice">{t("careers.raceWaiting")}</p>}
      <div className="actions">
        <button
          className="btn btn-primary"
          disabled={isWaiting}
          onClick={() => void navigate("/new-career")}
        >
          <Icon name="plus-lg" />
          {t("careers.new")}
        </button>
      </div>
      <CareerList careers={careers} isLocked={isWaiting} onSend={onSend} />
    </>
  );
};
