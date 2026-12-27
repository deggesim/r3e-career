import { useState, type FormEvent } from "react";
import type { Contract } from "../../core/career";
import {
  AI_LEVEL,
  AI_LEVEL_LOCK,
  RENEWAL_TRUST,
  termsOf,
} from "../../core/rules";
import { balanceOf, debriefsOf } from "../../core/season";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { percentText } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Plate } from "../components/Plate";
import { seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Contracts.module.css";

/** The team, the seat, what the team expects and what it pays. */
const Terms = ({
  contract,
  state: { career, catalog },
}: {
  contract: Contract;
  state: ScreenProps["state"];
}) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const seat = seatOf(catalog, contract.liveryId);
  const { salary, repairShare } = termsOf(contract);
  return (
    <>
      <h2 className={styles.team}>
        <Plate number={seat?.number} />
        {contract.teamName}
      </h2>
      {seat && <p>{t("contracts.seatOf", { driver: seat.driverName })}</p>}
      <Facts
        items={[
          [t("contracts.target"), t("topTarget", { target: contract.target })],
          [
            t("contracts.prestige"),
            t("outOf100", {
              value: career.teamPrestige[contract.teamName] ?? 0,
            }),
          ],
          [
            t("contracts.salary"),
            salary > 0 ? money(salary) : t("contracts.noSalary"),
          ],
          [t("contracts.repairShare"), percentText(i18n.language, repairShare)],
          // Still shown once signed: it explains the money of the season
          contract.price !== undefined && [
            t("contracts.price"),
            money(contract.price),
          ],
        ]}
      />
    </>
  );
};

/** The button of a seat for sale, and whether the player can pay it. */
const Purchase = ({
  offer: { liveryId, price },
  balance,
  onSend,
}: Pick<ScreenProps, "onSend"> & {
  offer: Contract & { price: number };
  balance: number;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const missing = price - balance;
  return (
    <>
      {missing > 0 && (
        <p id={`missing-${liveryId}`}>
          {t("contracts.tooExpensive", {
            balance: money(balance),
            missing: money(missing),
          })}
        </p>
      )}
      <div className="actions">
        <button
          disabled={missing > 0}
          aria-describedby={missing > 0 ? `missing-${liveryId}` : undefined}
          onClick={() => void onSend({ type: "accept-contract", liveryId })}
        >
          {t("contracts.buy")}
        </button>
      </div>
    </>
  );
};

const Offers = ({ state, onSend }: ScreenProps) => {
  const { t } = useTranslation();
  const money = useMoney();
  const balance = balanceOf(state.career);
  const { season, history } = state.career;
  const last = history.at(-1);
  const isRenewal = ({ teamName }: Contract) =>
    last !== undefined &&
    last.trust >= RENEWAL_TRUST &&
    last.contract.teamName === teamName;

  return (
    <section>
      <h1>{t("contracts.offers", { season: season.number })}</h1>
      <p>{t("contracts.choose")}</p>
      <Facts items={[[t("money.balance"), money(balance)]]} />
      <ul className={styles.offers}>
        {season.offers.map((offer) => (
          <li key={offer.liveryId} className={styles.offer}>
            {isRenewal(offer) && <p>{t("contracts.renewal")}</p>}
            {offer.price !== undefined && <p>{t("contracts.paid")}</p>}
            <Terms contract={offer} state={state} />
            {offer.price === undefined ? (
              <div className="actions">
                <button
                  className="primary"
                  onClick={() =>
                    void onSend({
                      type: "accept-contract",
                      liveryId: offer.liveryId,
                    })
                  }
                >
                  {t("contracts.sign", { team: offer.teamName })}
                </button>
              </div>
            ) : (
              <Purchase
                offer={{ ...offer, price: offer.price }}
                balance={balance}
                onSend={onSend}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const AiLevel = ({ state, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { season, history } = state.career;
  const { suggestedAiLevel } = state;
  const [level, setLevel] = useState(
    String(season.aiLevel ?? suggestedAiLevel.level),
  );
  const isFirstTime = season.aiLevel === undefined;
  const last = history.findLast(({ number }) => number < season.number);

  if (
    season.aiLevel !== undefined &&
    (season.phase !== "racing" || debriefsOf(season).length >= AI_LEVEL_LOCK)
  )
    return <p>{t("contracts.locked", { level: season.aiLevel })}</p>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const accepted = await onSend({
      type: "set-ai-level",
      level: Number(level),
    });
    if (accepted && isFirstTime) void navigate("/");
  };

  return (
    <>
      <p>
        {t(`contracts.suggestion.${suggestedAiLevel.source}`, {
          level: suggestedAiLevel.level,
          count: suggestedAiLevel.samples,
        })}
      </p>
      {last && <p>{t("contracts.lastLevel", { level: last.aiLevel })}</p>}
      <p id="level-help">{t("contracts.levelHelp", AI_LEVEL)}</p>
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <input
          type="number"
          required
          min={AI_LEVEL.min}
          max={AI_LEVEL.max}
          value={level}
          aria-label={t("contracts.level")}
          aria-describedby="level-help"
          onChange={(event) => setLevel(event.target.value)}
        />
        <button className={isFirstTime ? "primary" : undefined}>
          {t("contracts.confirm")}
        </button>
      </form>
    </>
  );
};

export const Contracts = (props: ScreenProps) => {
  const { t } = useTranslation();
  const { contract } = props.state.career.season;
  if (!contract) return <Offers {...props} />;
  return (
    <section>
      <h1>{t("contracts.current")}</h1>
      <div className={styles.offers}>
        <div className={styles.offer}>
          <Terms contract={contract} state={props.state} />
        </div>
      </div>
      <section className={styles.level}>
        <h2>{t("contracts.level")}</h2>
        <AiLevel {...props} />
      </section>
    </section>
  );
};
