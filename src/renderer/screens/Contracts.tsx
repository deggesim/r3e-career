import { useState, type FormEvent } from "react";
import type { Contract } from "../../core/career";
import { AI_LEVEL, AI_LEVEL_LOCK, RENEWAL_TRUST } from "../../core/rules";
import { debriefsOf } from "../../core/season";
import { texts } from "../../shared/texts";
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
  const seat = seatOf(catalog, contract.liveryId);
  return (
    <>
      <h2 className={styles.team}>
        <Plate number={seat?.number} />
        {contract.teamName}
      </h2>
      {seat && <p>{texts.contracts.seatOf(seat.driverName)}</p>}
      <Facts
        items={[
          [texts.contracts.target, texts.topTarget(contract.target)],
          [
            texts.contracts.prestige,
            texts.outOf100(career.teamPrestige[contract.teamName] ?? 0),
          ],
        ]}
      />
    </>
  );
};

const Offers = ({ state, onSend }: ScreenProps) => {
  const { season, history } = state.career;
  const last = history.at(-1);
  const isRenewal = ({ teamName }: Contract) =>
    last !== undefined &&
    last.trust >= RENEWAL_TRUST &&
    last.contract.teamName === teamName;

  return (
    <section>
      <h1>{texts.contracts.offers(season.number)}</h1>
      <p>{texts.contracts.choose}</p>
      <ul className={styles.offers}>
        {season.offers.map((offer) => (
          <li key={offer.liveryId} className={styles.offer}>
            {isRenewal(offer) && <p>{texts.contracts.renewal}</p>}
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
                {texts.contracts.sign(offer.teamName)}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

const AiLevel = ({ state, onSend, onOpen }: ScreenProps) => {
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
    return <p>{texts.contracts.locked(season.aiLevel)}</p>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const accepted = await onSend({
      type: "set-ai-level",
      level: Number(level),
    });
    if (accepted && isFirstTime) onOpen("home");
  };

  return (
    <>
      <p>{texts.contracts.suggestion(suggestedAiLevel)}</p>
      {last && <p>{texts.contracts.lastLevel(last.aiLevel)}</p>}
      <p id="level-help">
        {texts.contracts.levelHelp(AI_LEVEL.min, AI_LEVEL.max)}
      </p>
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <input
          type="number"
          required
          min={AI_LEVEL.min}
          max={AI_LEVEL.max}
          value={level}
          aria-label={texts.contracts.level}
          aria-describedby="level-help"
          onChange={(event) => setLevel(event.target.value)}
        />
        <button className={isFirstTime ? "primary" : undefined}>
          {texts.contracts.confirm}
        </button>
      </form>
    </>
  );
};

export const Contracts = (props: ScreenProps) => {
  const { contract } = props.state.career.season;
  if (!contract) return <Offers {...props} />;
  return (
    <section>
      <h1>{texts.contracts.current}</h1>
      <div className={styles.offers}>
        <div className={styles.offer}>
          <Terms contract={contract} state={props.state} />
        </div>
      </div>
      <section className={styles.level}>
        <h2>{texts.contracts.level}</h2>
        <AiLevel {...props} />
      </section>
    </section>
  );
};
