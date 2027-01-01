import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import {
  canBeSigned,
  MAX_CONTRACTS,
  signingProblem,
} from "../../core/careerEngine";
import { bankStatusOf } from "../../core/bank";
import type { Championship, Offer } from "../../core/careerYear";
import {
  balanceOf,
  debriefsOf,
  hasResult,
  isClosed,
  nextRaceOf,
} from "../../core/championship";
import {
  LEVELS,
  ROOKIE_REPAIR_SHARE,
  SPONSOR_GOALS,
  sponsorAmountOf,
  termsOf,
  WITHDRAWAL_COST,
  type SponsorGoal,
} from "../../core/ladder";
import { AI_LEVEL, AI_LEVEL_LOCK, ROOKIE_SEAT_PRICE } from "../../core/rules";
import { proposedMinutesOf, raceMinutesOf, seriesOf } from "../../core/series";
import { sponsorsOf, type Brand } from "../../core/sponsors";
import { dateText, percentText } from "../../shared/texts";
import { Bank } from "../components/Bank";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Facts } from "../components/Facts";
import { Icon } from "../components/Icon";
import { NextYear } from "../components/NextYear";
import { Picture } from "../components/Picture";
import { Plate } from "../components/Plate";
import { Rewards } from "../components/Rewards";
import { Sponsor } from "../components/Sponsor";
import { SponsorName } from "../components/SponsorName";
import { seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import { useSponsorGoal } from "../useSponsorGoal";
import styles from "./Contracts.module.css";

type TermsProps = Omit<ScreenProps, "onSend"> & {
  item: Offer | Championship;
};

/** The team and the seat. */
const Seat = ({ item: { contract }, catalog }: TermsProps) => {
  const { t } = useTranslation();
  const seat = seatOf(catalog, contract.liveryId);
  return (
    <>
      <p className={styles.team}>
        <Plate number={seat?.number} />
        {contract.teamName}
      </p>
      {seat && (
        <p className={styles.detail}>
          {seat.carName}
          <br />
          {t("contracts.seatOf", { driver: seat.driverName })}
        </p>
      )}
    </>
  );
};

/** What the team expects, what it pays, and how long and when the races are. */
const Terms = ({
  item: { seriesId, contract, rounds },
  state: { career },
  minutes,
}: TermsProps & { minutes: number }) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const { salary, repairShare } = termsOf(contract);
  return (
    <div className={styles.terms}>
      <Facts
        items={[
          [t("setup.race"), t("setup.minutes", { minutes })],
          [
            t("contracts.target"),
            t("averageTarget", { target: contract.target }),
          ],
          [
            t("contracts.prestige"),
            t("outOf100", {
              value: career.prestige[seriesId]?.[contract.teamName] ?? 0,
            }),
          ],
          [
            t("contracts.salary"),
            salary > 0 ? money(salary) : t("contracts.noSalary"),
          ],
          contract.targetBonus !== undefined && [
            t("money.targetBonus"),
            money(contract.targetBonus),
          ],
          [t("contracts.repairShare"), percentText(i18n.language, repairShare)],
          // Still shown once signed: it explains the money of the year
          contract.price !== undefined && [
            t("contracts.price"),
            money(contract.price),
          ],
        ]}
      />
      <p className={styles.dates}>
        <span>{t("contracts.dates")}</span>
        {rounds.map(({ date }) => (
          <time key={date} dateTime={date}>
            {dateText(i18n.language, date, "short")}
          </time>
        ))}
      </p>
      <Rewards level={contract.level} />
    </div>
  );
};

type SponsorChoice = { goal?: SponsorGoal; liveryId?: number };

/** The one sponsor of the year, for one of the ticked seats. */
const SponsorPicker = ({
  brands,
  seats,
  sponsored,
  choice,
  onChange,
}: {
  brands: Record<SponsorGoal, Brand>;
  seats: Offer[];
  sponsored: Offer;
  choice: SponsorChoice;
  onChange: (choice: SponsorChoice) => void;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const goalText = useSponsorGoal();
  const { contract } = sponsored;
  const { liveryId } = contract;
  return (
    <fieldset
      className={`card ${styles.sponsor}`}
      // Enter would sign every ticked seat
      onKeyDown={(event) => {
        if (event.key === "Enter") event.preventDefault();
      }}
    >
      <legend>{t("sponsor.choose")}</legend>
      <p>{t("sponsor.rule")}</p>
      {seats.length > 1 && (
        <label className={styles.length}>
          {t("sponsor.championship")}
          <select
            className="form-select"
            value={liveryId}
            onChange={(event) =>
              onChange({ ...choice, liveryId: Number(event.target.value) })
            }
          >
            {seats.map((offer) => (
              <option
                key={offer.contract.liveryId}
                value={offer.contract.liveryId}
              >
                {seriesOf(offer.seriesId).name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={styles.goal}>
        <input
          type="radio"
          name="sponsor"
          checked={choice.goal === undefined}
          onChange={() => onChange({ liveryId })}
        />
        {t("sponsor.none")}
      </label>
      {SPONSOR_GOALS.map((goal) => (
        <label key={goal} className={styles.goal}>
          <input
            type="radio"
            name="sponsor"
            checked={choice.goal === goal}
            // The seat too: another one ticked later must not take the sponsor away
            onChange={() => onChange({ goal, liveryId })}
          />
          <span>
            <span className={styles.brand}>
              <SponsorName brand={brands[goal]} />
              <span className={styles.trade}>
                {t(`sponsor.trades.${brands[goal].trade}`)}
              </span>
            </span>
            {goalText(contract, goal)}
            <span className={styles.payout}>
              {t("sponsor.terms", {
                gain: money(sponsorAmountOf(contract, goal), true),
                loss: money(-2 * sponsorAmountOf(contract, goal), true),
              })}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
};

const Offers = ({ state, catalog, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const goalText = useSponsorGoal();
  const { career } = state;
  const { number: year, offers } = career.year;
  const balance = balanceOf(career);
  const [chosenIds, setChosenIds] = useState<number[]>([]);
  const [sponsor, setSponsor] = useState<SponsorChoice>({});
  const brands = sponsorsOf(career.seed, year);
  const [isAsking, setIsAsking] = useState(false);
  /** What the player typed, by livery: it stays when the seat is unticked. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  const lengthOf = ({ seriesId, contract: { liveryId } }: Offer): string =>
    typed[liveryId] ?? String(proposedMinutesOf(career, seriesId));
  const title = useRef<HTMLHeadingElement>(null);
  const location = useLocation().state as { focusHeading?: boolean } | null;
  useEffect(() => {
    if (location?.focusHeading) title.current?.focus();
  }, [location]);
  // The offers can be drawn again while this screen is open
  const chosen = offers.filter(({ contract }) =>
    chosenIds.includes(contract.liveryId),
  );
  const levels = [...new Set(offers.map(({ contract }) => contract.level))];
  // A seat without a price stands out only next to seats that cost money
  const hasPaidSeat = offers.some(
    ({ contract }) => contract.price !== undefined,
  );

  /** The seat chosen for the sponsor. If it is not there, the first ticked one. */
  const sponsoredIn = (seats: Offer[]): Offer | undefined =>
    seats.find(({ contract }) => contract.liveryId === sponsor.liveryId) ??
    chosen[0] ??
    seats[0];
  const sponsored = sponsoredIn(chosen);
  const seatsIn = (seats: Offer[]) => {
    const sponsored = sponsoredIn(seats);
    return seats.map((offer) => ({
      seriesId: offer.seriesId,
      liveryId: offer.contract.liveryId,
      sponsor: offer === sponsored ? sponsor.goal : undefined,
    }));
  };
  const advanceOf = (seats: Offer[]) => {
    const sponsored = sponsoredIn(seats);
    return sponsored && sponsor.goal
      ? sponsorAmountOf(sponsored.contract, sponsor.goal)
      : 0;
  };
  const priceOf = (seats: Offer[]) =>
    seats.reduce((total, { contract }) => total + (contract.price ?? 0), 0);

  const withOthers = (offer: Offer) => [
    ...chosen.filter((each) => each !== offer),
    offer,
  ];
  /** Why `offer` cannot join the others. */
  const reasonFor = (offer: Offer): string | undefined => {
    const together = withOthers(offer);
    switch (signingProblem(career, seatsIn(together), catalog)) {
      case "too-many":
        return t("contracts.tooMany", { max: MAX_CONTRACTS });
      case "same-series":
        return t("contracts.sameSeries");
      case "same-dates": {
        const clash = chosen.find(
          (each) => each !== offer && each.turn === offer.turn,
        );
        return t("contracts.sameDates", {
          series: clash && seriesOf(clash.seriesId).name,
        });
      }
      case "not-owned":
        return t("contracts.notOwned");
      case "too-expensive":
        // A free seat is not the one that costs too much
        if (offer.contract.price === undefined) return undefined;
        return t("contracts.tooExpensive", {
          balance: money(balance),
          missing: money(priceOf(together) - balance - advanceOf(together)),
        });
      default:
        return undefined;
    }
  };

  const sign = async () => {
    const seats = seatsIn(chosen).map((seat, i) => ({
      ...seat,
      raceMinutes: Number(lengthOf(chosen[i]!)),
    }));
    // Back to the top: the page becomes the list of the contracts
    if (await onSend({ type: "sign-contracts", seats }))
      void navigate("/contracts", { replace: true });
  };
  // A sponsor can cost money later: it is signed only after a second yes
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sponsor.goal) setIsAsking(true);
    else void sign();
  };

  return (
    <form onSubmit={submit}>
      <h1 ref={title} tabIndex={-1}>
        {t("contracts.offers", { year })}
      </h1>
      <p>{t("contracts.choose", { max: MAX_CONTRACTS })}</p>
      {offers.some(({ contract }) => contract.rookie) && (
        <p>
          {t("contracts.rookie", {
            reputation: LEVELS[2].opensAt,
            price: money(ROOKIE_SEAT_PRICE),
            share: percentText(i18n.language, ROOKIE_REPAIR_SHARE),
          })}
        </p>
      )}
      {offers.some(
        ({ contract }) => contract.price !== undefined && !contract.rookie,
      ) && <p>{t("contracts.market")}</p>}
      <Facts items={[[t("money.balance"), money(balance)]]} />
      <Bank state={state} onSend={onSend} />
      {levels.sort().map((level) => (
        <section key={level} className={styles.level}>
          <h2>{t("level", { level })}</h2>
          <ul className={styles.offers}>
            {offers
              .filter(({ contract }) => contract.level === level)
              .map((offer) => {
                const { liveryId, price } = offer.contract;
                const isChosen = chosen.includes(offer);
                const reason = reasonFor(offer);
                const reasonId = `reason-${liveryId}`;
                const isFree = hasPaidSeat && price === undefined;
                const freeId = `free-${liveryId}`;
                return (
                  <li
                    key={liveryId}
                    className={`card ${styles.offer} ${isFree ? styles.free : ""} ${isChosen ? styles.chosen : ""}`}
                  >
                    <div>
                      {isFree && (
                        <p id={freeId} className={styles.badge}>
                          {t("contracts.free")}
                        </p>
                      )}
                      <label className={styles.pick}>
                        <input
                          type="checkbox"
                          checked={isChosen}
                          // Open too when only a sponsor can pay for it
                          disabled={
                            !isChosen &&
                            !canBeSigned(
                              career,
                              seatsIn(withOthers(offer)),
                              catalog,
                            )
                          }
                          aria-label={`${seriesOf(offer.seriesId).name}, ${offer.contract.teamName}`}
                          aria-describedby={
                            [isFree && freeId, reason && reasonId]
                              .filter(Boolean)
                              .join(" ") || undefined
                          }
                          onChange={() => {
                            setChosenIds(
                              isChosen
                                ? chosenIds.filter((id) => id !== liveryId)
                                : [...chosenIds, liveryId],
                            );
                            // A new seat must not take the sponsor from the one that has it now
                            if (
                              !isChosen &&
                              sponsored &&
                              liveryId !== sponsor.liveryId
                            )
                              setSponsor({
                                ...sponsor,
                                liveryId: sponsored.contract.liveryId,
                              });
                          }}
                        />
                        {seriesOf(offer.seriesId).name}
                      </label>
                      <Seat item={offer} state={state} catalog={catalog} />
                      {offer.isRenewal && (
                        <p className={styles.note}>{t("contracts.renewal")}</p>
                      )}
                      {price !== undefined && (
                        <p className={styles.note}>{t("contracts.paid")}</p>
                      )}
                      {isChosen && (
                        <label className={styles.length}>
                          {t("contracts.raceMinutes")}
                          <input
                            className="form-control"
                            type="number"
                            required
                            min={1}
                            value={lengthOf(offer)}
                            // Enter would sign every ticked seat
                            onKeyDown={(event) => {
                              if (event.key === "Enter") event.preventDefault();
                            }}
                            onChange={(event) =>
                              setTyped({
                                ...typed,
                                [liveryId]: event.target.value,
                              })
                            }
                          />
                        </label>
                      )}
                      {reason && (
                        <p id={reasonId} className={styles.reason}>
                          {reason}
                        </p>
                      )}
                    </div>
                    <Terms
                      item={offer}
                      state={state}
                      catalog={catalog}
                      minutes={proposedMinutesOf(career, offer.seriesId)}
                    />
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {sponsored && (
        <SponsorPicker
          brands={brands}
          seats={chosen}
          sponsored={sponsored}
          choice={sponsor}
          onChange={setSponsor}
        />
      )}
      <div className={styles.sign}>
        <p role="status">
          {t("contracts.seats", { chosen: chosen.length, max: MAX_CONTRACTS })}
          {priceOf(chosen) > 0 &&
            ` · ${t("contracts.total", { total: money(priceOf(chosen)) })}`}
          {advanceOf(chosen) > 0 &&
            ` · ${t("sponsor.advance", { amount: money(advanceOf(chosen)) })}`}
        </p>
        <button
          className="btn btn-primary"
          disabled={
            signingProblem(career, seatsIn(chosen), catalog) !== undefined
          }
        >
          <Icon name="pen" />
          {t("contracts.sign")}
        </button>
      </div>
      {isAsking && sponsored && sponsor.goal && (
        <ConfirmDialog
          title={t("sponsor.confirmTitle", {
            name: brands[sponsor.goal].name,
          })}
          confirm={t("contracts.sign")}
          icon="pen"
          onConfirm={() => void sign()}
          onClose={() => setIsAsking(false)}
        >
          <p>
            <SponsorName brand={brands[sponsor.goal]} />
          </p>
          <p>{goalText(sponsored.contract, sponsor.goal)}</p>
          <p>
            {t("sponsor.terms", {
              gain: money(advanceOf(chosen), true),
              loss: money(-2 * advanceOf(chosen), true),
            })}
          </p>
        </ConfirmDialog>
      )}
    </form>
  );
};

const levelInputId = (seriesId: string) => `level-${seriesId}`;

const AiLevel = ({
  championship,
  state,
  onSend,
}: Pick<ScreenProps, "state" | "onSend"> & { championship: Championship }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { year, history } = state.career;
  const { seriesId, aiLevel } = championship;
  const suggested = state.suggestedAiLevels[seriesId]!;
  const [level, setLevel] = useState(String(aiLevel ?? suggested.level));
  const [isSaved, setIsSaved] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const isFirstTime = aiLevel === undefined;
  const last = history
    .flatMap(({ championships }) => championships)
    .findLast((past) => past.seriesId === seriesId)?.aiLevel;

  if (
    aiLevel !== undefined &&
    (isClosed(championship) || debriefsOf(championship).length >= AI_LEVEL_LOCK)
  )
    return <p>{t("contracts.locked", { level: aiLevel })}</p>;

  const save = async () => {
    const accepted = await onSend({
      type: "set-ai-level",
      seriesId,
      level: Number(level),
    });
    if (!accepted) return;
    if (!isFirstTime) return setIsSaved(true);
    const next = year.championships.find(
      (each) => each !== championship && each.aiLevel === undefined,
    );
    // The focus also brings it into view
    if (next) document.getElementById(levelInputId(next.seriesId))?.focus();
    else void navigate("/");
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsAsking(true);
  };

  const helpId = `help-${seriesId}`;
  return (
    <>
      <p>
        {t(`contracts.suggestion.${suggested.source}`, {
          level: suggested.level,
          count: suggested.samples,
        })}
      </p>
      {last !== undefined && <p>{t("contracts.lastLevel", { level: last })}</p>}
      <p id={helpId}>{t("contracts.levelHelp", AI_LEVEL)}</p>
      <form className={styles.form} onSubmit={submit}>
        <input
          className="form-control"
          id={levelInputId(seriesId)}
          type="number"
          required
          min={AI_LEVEL.min}
          max={AI_LEVEL.max}
          value={level}
          aria-label={t("contracts.level")}
          aria-describedby={helpId}
          onChange={(event) => {
            setLevel(event.target.value);
            setIsSaved(false);
          }}
        />
        <button
          className={`btn ${isFirstTime ? "btn-primary" : "btn-outline-secondary"}`}
          disabled={Number(level) === aiLevel}
        >
          <Icon name="check-lg" />
          {t("contracts.confirm")}
        </button>
        <p role="status">
          {isSaved && t("contracts.saved", { level: aiLevel })}
        </p>
      </form>
      {isAsking && (
        <ConfirmDialog
          title={t("contracts.confirmTitle", {
            level: Number(level),
            series: seriesOf(seriesId).name,
          })}
          confirm={t("contracts.confirm")}
          icon="check-lg"
          onConfirm={() => void save()}
          onClose={() => setIsAsking(false)}
        >
          <p>{t("contracts.levelHelp", AI_LEVEL)}</p>
        </ConfirmDialog>
      )}
    </>
  );
};

/** Asks, with the cost, before the player leaves a championship. */
const Withdraw = ({
  championship,
  state: { career },
  onSend,
  onDone,
}: Pick<ScreenProps, "state" | "onSend"> & {
  championship: Championship;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const [isAsking, setIsAsking] = useState(false);
  const {
    seriesId,
    contract,
    contract: { price },
    sponsor,
  } = championship;
  const isWaiting = nextRaceOf(career.year)?.round.status === "awaiting-result";

  const withdraw = async () => {
    if (await onSend({ type: "withdraw", seriesId })) onDone();
  };

  const reasonId = `withdraw-${seriesId}`;
  return (
    <div className="actions">
      <button
        className="btn btn-outline-secondary"
        disabled={isWaiting}
        aria-describedby={isWaiting ? reasonId : undefined}
        onClick={() => setIsAsking(true)}
      >
        <Icon name="box-arrow-left" />
        {t("contracts.withdraw")}
      </button>
      {isWaiting && (
        <p id={reasonId} className={styles.waiting}>
          {t("contracts.withdrawWaiting")}
        </p>
      )}
      {isAsking && (
        <ConfirmDialog
          title={t("contracts.withdrawTitle", {
            series: seriesOf(seriesId).name,
          })}
          confirm={t("contracts.withdrawNow")}
          cancel={t("contracts.stay")}
          icon="box-arrow-left"
          onConfirm={() => void withdraw()}
          onClose={() => setIsAsking(false)}
        >
          {hasResult(championship) ? (
            <p>
              {t("contracts.withdrawCost", { points: WITHDRAWAL_COST })}
              {sponsor &&
                ` ${t("sponsor.withdrawCost", { amount: money(2 * sponsorAmountOf(contract, sponsor)) })}`}
            </p>
          ) : (
            <p>
              {t("contracts.withdrawFree")}
              {price !== undefined &&
                ` ${t("contracts.withdrawRefund", { price: money(price) })}`}
              {sponsor && ` ${t("sponsor.withdrawFree")}`}
            </p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
};

export const Contracts = ({ state, catalog, onSend }: ScreenProps) => {
  const { t } = useTranslation();
  const { career } = state;
  const isOver = bankStatusOf(career) === "bankrupt";
  const title = useRef<HTMLHeadingElement>(null);
  const { phase, number: year, championships } = state.career.year;
  if (phase === "offers")
    return <Offers state={state} catalog={catalog} onSend={onSend} />;
  return (
    <>
      <h1 ref={title} tabIndex={-1}>
        {t("contracts.current")}
      </h1>
      {championships.length === 0 && <p>{t("season.none", { year })}</p>}
      {phase === "finished" && (
        <section className="notice">
          <h2>{t("home.finishedTitle", { year })}</h2>
          <NextYear state={state} onSend={onSend} />
        </section>
      )}
      <div className={styles.contracts}>
        {championships.map((championship) => {
          const { seriesId } = championship;
          const titleId = `contract-${seriesId}`;
          return (
            <section
              key={seriesId}
              aria-labelledby={titleId}
              className={`card ${styles.contract}`}
            >
              <div className={styles.columns}>
                <div>
                  <h2 id={titleId}>
                    <Picture
                      id={championship.contract.liveryId}
                      kind="car"
                      isLarge
                    />{" "}
                    {seriesOf(seriesId).name}
                  </h2>
                  <Seat item={championship} state={state} catalog={catalog} />
                </div>
                <Terms
                  item={championship}
                  state={state}
                  catalog={catalog}
                  minutes={raceMinutesOf(career, championship)}
                />
              </div>
              <Sponsor championship={championship} />
              {championship.withdrawn ? (
                <h3>{t("home.withdrawn")}</h3>
              ) : isOver ? (
                <h3>{t("bank.bankruptTitle")}</h3>
              ) : (
                <>
                  <h3>{t("contracts.level")}</h3>
                  <AiLevel
                    championship={championship}
                    state={state}
                    onSend={onSend}
                  />
                </>
              )}
              {!isOver && !isClosed(championship) && (
                <Withdraw
                  championship={championship}
                  state={state}
                  onSend={onSend}
                  // The button is gone with the championship
                  onDone={() => title.current?.focus()}
                />
              )}
            </section>
          );
        })}
      </div>
    </>
  );
};
