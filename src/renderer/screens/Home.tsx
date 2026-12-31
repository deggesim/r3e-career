import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { adviseAiLevel } from "../../core/aiLevel";
import type { CareerMessage, Championship, Year } from "../../core/careerYear";
import { bankStatusOf } from "../../core/bank";
import {
  balanceOf,
  debriefsOf,
  finalPositionOf,
  hasResult,
  isClosed,
  lastRaceOf,
  nextRaceOf,
  racesOf,
  sponsorStatusOf,
  standingsOf,
  trustOf,
  type RaceOfYear,
} from "../../core/championship";
import { termsOf } from "../../core/ladder";
import { RENEWAL_TRUST, ROUNDS } from "../../core/rules";
import { seriesOf, SESSIONS, raceMinutesOf } from "../../core/series";
import type { ReadyState } from "../../shared/contracts";
import { letterOf } from "../../shared/letters";
import {
  layoutOf,
  dateText,
  debriefReason,
  percentText,
  positionText,
  signed,
} from "../../shared/texts";
import { Bank, LoanPicker } from "../components/Bank";
import { Facts } from "../components/Facts";
import { Icon } from "../components/Icon";
import { NextYear } from "../components/NextYear";
import { OwnershipForm } from "../components/OwnershipForm";
import { Picture } from "../components/Picture";
import { Standings } from "../components/Standings";
import type { ScreenProps } from "../screen";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import styles from "./Home.module.css";

type RaceProps = Omit<ScreenProps, "onSend"> & { race: RaceOfYear };

/** What to copy into RaceRoom's menu when the app could not start the race. */
const Checklist = ({
  race: { championship, round },
  state: { career, checklist },
  catalog,
}: RaceProps) => {
  const { t } = useTranslation();
  const { seriesId, contract, aiLevel } = championship;
  const { track, layout } = layoutOf(catalog, round.layoutId, t);
  const minutes = (value: number) => t("setup.minutes", { minutes: value });
  return (
    <>
      <Facts
        items={[
          [t("setup.track"), [track, layout].filter(Boolean).join(", ")],
          [t("setup.series"), seriesOf(seriesId).name],
          !!checklist?.carName && [t("setup.car"), checklist.carName],
          [
            t("setup.livery"),
            [checklist?.number, contract.teamName].filter(Boolean).join(" "),
          ],
          [t("setup.level"), aiLevel],
          [t("setup.opponents"), checklist?.opponents],
          [t("setup.practice"), minutes(SESSIONS.practiceMinutes)],
          [t("setup.qualifying"), minutes(SESSIONS.qualifyingMinutes)],
          [t("setup.race"), minutes(raceMinutesOf(career, championship))],
        ]}
      />
      <p>{t("setup.rivals")}</p>
    </>
  );
};

const DoubtfulResult = ({
  differences,
  onSend,
}: Pick<ScreenProps, "onSend"> &
  Pick<NonNullable<ReadyState["doubtfulResult"]>, "differences">) => {
  const { t } = useTranslation();
  const resolve = (accept: boolean) =>
    void onSend({ type: "resolve-doubtful-result", accept });
  return (
    <div role="alert" className="notice">
      <h2>{t("doubtful.title")}</h2>
      {differences.map((difference) => (
        <p key={difference}>{t(`doubtful.differences.${difference}`)}</p>
      ))}
      <div className="actions">
        <button
          className="btn btn-outline-secondary"
          onClick={() => resolve(true)}
        >
          <Icon name="check-lg" />
          {t("doubtful.accept")}
        </button>
        <button
          className="btn btn-outline-secondary"
          onClick={() => resolve(false)}
        >
          <Icon name="x-lg" />
          {t("doubtful.refuse")}
        </button>
      </div>
    </div>
  );
};

const NextRace = ({
  race,
  state,
  catalog,
  onSend,
}: RaceProps & ScreenProps) => {
  const { t, i18n } = useTranslation();
  const { career, launch, doubtfulResult } = state;
  const { championship, index, round } = race;
  const { track, layout } = layoutOf(catalog, round.layoutId, t);

  return (
    <>
      <p className={styles.round}>
        {[
          seriesOf(championship.seriesId).name,
          t("home.round", {
            round: index + 1,
            rounds: championship.rounds.length,
          }),
          dateText(i18n.language, round.date, "long"),
        ].join(" · ")}
      </p>
      <h1>{track}</h1>
      <p className={styles.layout}>{layout}</p>
      <p>
        {t("home.sessions", {
          race: raceMinutesOf(career, championship),
          practice: SESSIONS.practiceMinutes,
          qualifying: SESSIONS.qualifyingMinutes,
          level: championship.aiLevel,
        })}
      </p>
      {round.status === "scheduled" ? (
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => void onSend({ type: "race" })}
          >
            <Icon name="flag-fill" />
            {t("home.race")}
          </button>
        </div>
      ) : (
        <>
          {/* Where the Race button was: a double click must not reach Cancel */}
          <p role="status" className={styles.waiting}>
            {t("home.waiting")}
          </p>
          {doubtfulResult && (
            <DoubtfulResult
              differences={doubtfulResult.differences}
              onSend={onSend}
            />
          )}
          <p>{t(`home.${launch ?? "starting"}`)}</p>
          {launch === "guided" && (
            <Checklist race={race} state={state} catalog={catalog} />
          )}
          <div className="actions">
            <button
              className="btn btn-outline-secondary"
              onClick={() => void onSend({ type: "import-result-file" })}
            >
              <Icon name="box-arrow-in-down" />
              {t("importResult")}
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() => void onSend({ type: "cancel-race" })}
            >
              <Icon name="x-lg" />
              {t("home.cancel")}
            </button>
          </div>
        </>
      )}
    </>
  );
};

/** The one thing to do now. */
const NextStep = ({ state, catalog, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { year, driverName } = state.career;
  const { number, phase } = year;
  const race = nextRaceOf(year);
  const status = bankStatusOf(state.career);
  if (status === "bankrupt")
    return (
      <>
        <h1>{t("bank.bankruptTitle")}</h1>
        <p>{t("bank.bankrupt", { driver: driverName })}</p>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => void navigate("/new-career")}
          >
            <Icon name="plus-lg" />
            {t("careers.new")}
          </button>
          <button
            className="btn btn-outline-secondary"
            onClick={() => void navigate("/driver")}
          >
            <Icon name="person-vcard" />
            {t("bank.look")}
          </button>
        </div>
      </>
    );
  // A race launched before there was a bank is not interrupted
  if (status && race?.round.status !== "awaiting-result")
    return <LoanPicker state={state} onSend={onSend} />;
  if (state.needsOwnership)
    return (
      <>
        <h1>{t("home.updateTitle")}</h1>
        <p>{t("home.updateHelp")}</p>
        <OwnershipForm state={state} catalog={catalog} onSend={onSend} />
      </>
    );
  if (phase === "offers")
    return (
      <>
        <h1>{t("home.offersTitle", { year: number })}</h1>
        <p>
          {t("home.offers", {
            count: year.offers.length,
          })}
        </p>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => void navigate("/contracts")}
          >
            <Icon name="file-earmark-text" />
            {t("home.seeOffers")}
          </button>
        </div>
      </>
    );
  if (!race)
    return (
      <>
        <h1>{t("home.finishedTitle", { year: number })}</h1>
        <NextYear state={state} onSend={onSend}>
          <button
            className="btn btn-outline-secondary"
            onClick={() => void navigate("/season")}
          >
            <Icon name="calendar3" />
            {t("home.seeSummary")}
          </button>
        </NextYear>
      </>
    );
  if (race.championship.aiLevel === undefined)
    return (
      <>
        <p className={styles.round}>
          {seriesOf(race.championship.seriesId).name}
        </p>
        <h1>{t("home.levelTitle")}</h1>
        <p>{t("home.level")}</p>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => void navigate("/contracts")}
          >
            <Icon name="sliders" />
            {t("home.setLevel")}
          </button>
        </div>
      </>
    );
  return (
    <NextRace race={race} state={state} catalog={catalog} onSend={onSend} />
  );
};

/** After the first race of a championship, when its pace asks for another AI level. */
const LevelAdvice = ({
  race: { championship, index },
  state: { career },
  onSend,
}: Pick<ScreenProps, "state" | "onSend"> & { race: RaceOfYear }) => {
  const { t } = useTranslation();
  const status = useRef<HTMLParagraphElement>(null);
  const { seriesId, contract, aiLevel, rounds, withdrawn } = championship;
  const { report, aiLevel: raced } = rounds[index]!;
  if (index > 0 || withdrawn || !report || raced === undefined) return null;
  if (bankStatusOf(career) === "bankrupt") return null;
  const advice = adviseAiLevel(report, contract.liveryId, raced);
  // A level set by hand to something else has answered the advice
  if (advice === undefined || (aiLevel !== raced && aiLevel !== advice))
    return null;

  const accept = async () => {
    const command = { type: "set-ai-level", seriesId, level: advice } as const;
    // The button goes away once pressed: the focus moves to what replaces it
    if (await onSend(command)) status.current?.focus();
  };

  return (
    <>
      {aiLevel === raced && (
        <>
          <p>
            <strong>
              {t("debrief.levelAdvice", { level: raced, advice })}
            </strong>
          </p>
          <div className="actions">
            <button
              className="btn btn-outline-secondary"
              onClick={() => void accept()}
            >
              <Icon name="sliders" />
              {t("debrief.useLevel", { level: advice })}
            </button>
          </div>
        </>
      )}
      <p role="status" ref={status} tabIndex={-1}>
        {aiLevel === advice && t("debrief.levelSaved", { level: advice })}
      </p>
    </>
  );
};

/** What the last race changed, for a player who comes back from the game. */
const LastResult = ({
  race,
  balance,
  state,
  onSend,
}: Pick<ScreenProps, "state" | "onSend"> & {
  race: RaceOfYear;
  balance: number;
}) => {
  const { championship, index } = race;
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const { seriesId, contract, rounds } = championship;
  const {
    position,
    trustChange,
    trust,
    money: { salary, prize, repairs },
  } = debriefsOf(championship)[index]!;
  const { instalment } = rounds[index]!;
  const isLast = isClosed(championship) && index === rounds.length - 1;
  const sponsor = isLast ? sponsorStatusOf(championship) : undefined;
  const placeAfter = (races: number) =>
    standingsOf({ ...championship, rounds: rounds.slice(0, races) }).findIndex(
      ({ liveryId }) => liveryId === contract.liveryId,
    ) + 1;
  const now = placeAfter(index + 1);
  const movedFrom = (before: number) =>
    t(before === now ? "debrief.same" : "debrief.moved", {
      before,
      after: now,
    });

  return (
    <section className={styles.block}>
      <h2>
        {t("debrief.title", {
          series: seriesOf(seriesId).name,
          round: index + 1,
        })}
      </h2>
      <Facts
        items={[
          [t("debrief.result"), positionText(t, position)],
          [t("debrief.trust"), `${signed(trustChange)} → ${trust}`],
          [
            t("debrief.championship"),
            // Before the first race there were no standings
            index === 0 ? positionText(t, now) : movedFrom(placeAfter(index)),
          ],
        ]}
      />
      <p>{debriefReason(t, contract.target, position, trustChange)}</p>
      <Facts
        items={[
          [t("money.salary"), money(salary, true)],
          [t("money.prize"), money(prize, true)],
          repairs !== undefined && [
            t("money.repairs"),
            money(-repairs.paid, true),
          ],
          sponsor !== undefined && [
            t("sponsor.title"),
            money(sponsor.settlement, true),
          ],
          instalment !== undefined && [
            t("bank.instalment"),
            money(-instalment, true),
          ],
          [t("money.balance"), money(balance)],
        ]}
      />
      {!repairs && <p>{t("money.notRead")}</p>}
      {repairs && repairs.cost > 0 && (
        <p>
          {repairs.hits > 0 && `${t("money.hits", { count: repairs.hits })} `}
          {t("money.share", {
            cost: money(repairs.cost),
            share: percentText(i18n.language, termsOf(contract).repairShare),
          })}
        </p>
      )}
      <LevelAdvice race={race} state={state} onSend={onSend} />
    </section>
  );
};

const Championships = ({
  year: { number, championships },
  next,
}: {
  year: Year;
  next?: RaceOfYear;
}) => {
  const { t, i18n } = useTranslation();
  const average = useAverage();
  /** The date of its next race, or why there is none. */
  const nextIn = ({ rounds, withdrawn }: Championship) => {
    if (withdrawn) return t("home.withdrawn");
    const round = rounds.find(({ status }) => status !== "done");
    return round
      ? dateText(i18n.language, round.date, "short")
      : t("home.over");
  };
  return (
    <table className="table" aria-labelledby="championships">
      <thead>
        <tr>
          <th scope="col">{t("season.series")}</th>
          <th scope="col">{t("standings.position")}</th>
          <th scope="col">{t("season.average")}</th>
          <th scope="col">{t("season.target")}</th>
          <th scope="col">{t("home.trust")}</th>
          <th scope="col">{t("home.nextRace")}</th>
        </tr>
      </thead>
      <tbody>
        {championships.map((championship) => {
          const { seriesId, contract } = championship;
          return (
            <tr
              key={seriesId}
              aria-current={championship === next?.championship || undefined}
            >
              <td>
                <div className={styles.series}>
                  <Picture id={contract.liveryId} kind="car" isLarge />
                  <div>
                    <Link to={`/season/${number}/${seriesId}`}>
                      {seriesOf(seriesId).name}
                    </Link>
                    <div className={styles.team}>{contract.teamName}</div>
                  </div>
                </div>
              </td>
              <td>
                {hasResult(championship)
                  ? positionText(t, finalPositionOf(championship))
                  : "–"}
              </td>
              <td>{average(championship)}</td>
              <td>{t("home.top", { target: contract.target })}</td>
              <td>{trustOf(championship)}</td>
              <td>{nextIn(championship)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

/** The newest messages, before the player asks for all. */
const NEWEST = 5;

const Mail = ({ state, catalog, onSend }: ScreenProps) => {
  const { t, i18n } = useTranslation();
  const { messages, year } = state.career;
  const [isOpen, setIsOpen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Past years leave the list once read
  const shown = messages
    .filter((message) => !message.read || message.year === year.number)
    .toReversed();

  // Each of these buttons goes away once pressed: the focus moves to something that stays
  const markRead = async (message: CareerMessage, item: HTMLElement | null) => {
    if (!(await onSend({ type: "mark-read", messageId: message.id }))) return;
    (message.year === year.number ? item : title.current)?.focus();
  };

  const markAllRead = async () => {
    if (await onSend({ type: "mark-all-read" })) title.current?.focus();
  };
  const showAll = () => {
    flushSync(() => setIsOpen(true));
    list.current?.querySelectorAll("li")[NEWEST]?.focus();
  };

  return (
    <section className={styles.block} aria-labelledby="mail">
      <h2 id="mail" ref={title} tabIndex={-1}>
        <Icon name="envelope" />
        {t("home.mail")}
      </h2>
      {shown.length === 0 && <p>{t("home.noMail")}</p>}
      {shown.some(({ read }) => !read) && (
        <div className={styles.more}>
          <button
            className="btn btn-outline-secondary"
            onClick={() => void markAllRead()}
          >
            <Icon name="check2-all" />
            {t("home.markAllRead")}
          </button>
        </div>
      )}
      <ul className={styles.mail} ref={list}>
        {(isOpen ? shown : shown.slice(0, NEWEST)).map((message) => {
          const { id, read, seriesId, round } = message;
          return (
            <li key={id} tabIndex={-1}>
              <p className={styles.from}>
                {[
                  message.year,
                  seriesId && seriesOf(seriesId).name,
                  round !== undefined && `${t("season.round")} ${round + 1}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className={read ? undefined : styles.unread}>
                {letterOf(
                  message,
                  state.career,
                  catalog,
                  i18n,
                )?.paragraphs.join(" ")}
              </p>
              {!read && (
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={(event) =>
                    void markRead(message, event.currentTarget.closest("li"))
                  }
                >
                  <Icon name="envelope-check" />
                  {t("home.markRead")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!isOpen && shown.length > NEWEST && (
        <div className={styles.more}>
          <button className="btn btn-outline-secondary" onClick={showAll}>
            <Icon name="chevron-down" />
            {t("home.showAll", { total: shown.length })}
          </button>
        </div>
      )}
    </section>
  );
};

export const Home = (props: ScreenProps) => {
  const { t } = useTranslation();
  const money = useMoney();
  const { career } = props.state;
  const { championships } = career.year;
  const races = racesOf(championships);
  const balance = balanceOf(career);
  const last = lastRaceOf(career.year);

  return (
    <>
      <div className={styles.flag} aria-hidden="true">
        {/* In winter there are no races yet: the columns of one championship */}
        {Array.from({ length: races.length || ROUNDS }, (_, index) => (
          <span
            key={index}
            className={`${styles.column} ${races[index]?.round.status === "done" ? styles.done : ""}`}
          />
        ))}
      </div>
      <NextStep {...props} />
      {last && (
        <LastResult
          race={last}
          balance={balance}
          state={props.state}
          onSend={props.onSend}
        />
      )}
      <Bank state={props.state} onSend={props.onSend} />
      {championships.length > 0 && (
        <section className={styles.block}>
          <h2 id="championships">{t("championships")}</h2>
          <Championships year={career.year} next={nextRaceOf(career.year)} />
          <p>{t("home.renewal", { trust: RENEWAL_TRUST })}</p>
          {/* The last result shows it too */}
          {!last && <Facts items={[[t("money.balance"), money(balance)]]} />}
        </section>
      )}
      <div className={styles.columns}>
        {last && (
          <section className={styles.block}>
            <h2>
              {t("home.standings", {
                series: seriesOf(last.championship.seriesId).name,
              })}
            </h2>
            <Standings
              championship={last.championship}
              driverName={career.driverName}
              catalog={props.catalog}
              nearby
            />
          </section>
        )}
        <Mail {...props} />
      </div>
    </>
  );
};
