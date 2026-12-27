import { useState, type FormEvent } from "react";
import type { Contract } from "../../core/career";
import { AI_LEVEL, AI_LEVEL_LOCK, RENEWAL_TRUST } from "../../core/rules";
import { debriefsOf } from "../../core/season";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Facts } from "../components/Facts";
import { Plate } from "../components/Plate";
import { seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import styles from "./Contracts.module.css";

/** The team, the seat and what the team expects. */
const Terms = ({
  contract,
  state: { career, catalog },
}: {
  contract: Contract;
  state: ScreenProps["state"];
}) => {
  const { t } = useTranslation();
  const seat = seatOf(catalog, contract.liveryId);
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
        ]}
      />
    </>
  );
};

const Offers = ({ state, onSend }: ScreenProps) => {
  const { t } = useTranslation();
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
      <ul className={styles.offers}>
        {season.offers.map((offer) => (
          <li key={offer.liveryId} className={styles.offer}>
            {isRenewal(offer) && <p>{t("contracts.renewal")}</p>}
            <Terms contract={offer} state={state} />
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
