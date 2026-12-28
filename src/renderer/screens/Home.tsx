import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import type { Championship } from "../../core/careerYear";
import {
  balanceOf,
  debriefsOf,
  finalPositionOf,
  isClosed,
  lastRaceOf,
  nextRaceOf,
  standingsOf,
  trustOf,
  type RaceOfYear,
} from "../../core/championship";
import { termsOf } from "../../core/ladder";
import { RENEWAL_TRUST, ROUNDS } from "../../core/rules";
import { seriesOf, SESSIONS } from "../../core/series";
import type { ReadyState } from "../../shared/contracts";
import {
  dateText,
  debriefReason,
  mailText,
  percentText,
  positionText,
  signed,
} from "../../shared/texts";
import { Facts } from "../components/Facts";
import { OwnershipForm } from "../components/OwnershipForm";
import { Standings } from "../components/Standings";
import { layoutOf, seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useAverage } from "../useAverage";
import { useMoney } from "../useMoney";
import styles from "./Home.module.css";

type RaceProps = Omit<ScreenProps, "onSend"> & { race: RaceOfYear };

/** What to copy into RaceRoom's menu when the app could not start the race. */
const Checklist = ({
  race: { championship, round },
  state: { career },
  catalog,
}: RaceProps) => {
  const { t } = useTranslation();
  const { seriesId, contract, grid, aiLevel } = championship;
  const { track, layout } = layoutOf(catalog, round.layoutId, t);
  const seat = seatOf(catalog, contract.liveryId);
  const minutes = (value: number) => t("setup.minutes", { minutes: value });
  return (
    <>
      <Facts
        items={[
          [t("setup.track"), [track, layout].filter(Boolean).join(", ")],
          [t("setup.series"), seriesOf(seriesId).name],
          seat !== undefined && [t("setup.car"), seat.carName],
          [
            t("setup.livery"),
            [seat?.number, contract.teamName].filter(Boolean).join(" "),
          ],
          [t("setup.level"), aiLevel],
          [t("setup.opponents"), grid.length - 1],
          [t("setup.practice"), minutes(SESSIONS.practiceMinutes)],
          [t("setup.qualifying"), minutes(SESSIONS.qualifyingMinutes)],
          [t("setup.race"), minutes(career.raceMinutes)],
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
        <button onClick={() => resolve(true)}>{t("doubtful.accept")}</button>
        <button onClick={() => resolve(false)}>{t("doubtful.refuse")}</button>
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
          race: career.raceMinutes,
          practice: SESSIONS.practiceMinutes,
          qualifying: SESSIONS.qualifyingMinutes,
          level: championship.aiLevel,
        })}
      </p>
      {round.status === "scheduled" ? (
        <div className="actions">
          <button
            className="primary"
            onClick={() => void onSend({ type: "race" })}
          >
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
            <button onClick={() => void onSend({ type: "import-result-file" })}>
              {t("importResult")}
            </button>
            <button onClick={() => void onSend({ type: "cancel-race" })}>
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
  const { year } = state.career;
  const { number, phase } = year;
  const race = nextRaceOf(year);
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
            // A seat for sale is not a team that wants the driver
            count: year.offers.filter(
              ({ contract }) => contract.price === undefined,
            ).length,
          })}
        </p>
        <div className="actions">
          <button
            className="primary"
            onClick={() => void navigate("/contracts")}
          >
            {t("home.seeOffers")}
          </button>
        </div>
      </>
    );
  if (!race) {
    const startNextYear = async () => {
      if (await onSend({ type: "start-next-year" }))
        void navigate("/contracts");
    };
    return (
      <>
        <h1>{t("home.finishedTitle", { year: number })}</h1>
        {year.result?.debtCleared && <p>{t("money.debtCleared")}</p>}
        <div className="actions">
          <button className="primary" onClick={() => void startNextYear()}>
            {t("home.nextYear", { year: number + 1 })}
          </button>
          <button onClick={() => void navigate("/season")}>
            {t("home.seeSummary")}
          </button>
        </div>
      </>
    );
  }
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
            className="primary"
            onClick={() => void navigate("/contracts")}
          >
            {t("home.setLevel")}
          </button>
        </div>
      </>
    );
  return (
    <NextRace race={race} state={state} catalog={catalog} onSend={onSend} />
  );
};

/** What the last race changed, for a player who comes back from the game. */
const LastResult = ({
  race: { championship, index },
  balance,
}: {
  race: RaceOfYear;
  balance: number;
}) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const { seriesId, contract, rounds } = championship;
  const {
    position,
    trustChange,
    trust,
    money: { salary, prize, repairs },
  } = debriefsOf(championship)[index]!;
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
    </section>
  );
};

const ChampionshipBlock = ({
  championship,
  year,
}: {
  championship: Championship;
  year: number;
}) => {
  const { t, i18n } = useTranslation();
  const average = useAverage();
  const { seriesId, contract, rounds } = championship;
  const next = rounds.find(({ status }) => status !== "done");
  const hasResults = rounds.some(({ status }) => status === "done");
  return (
    <li>
      <h3>
        <Link to={`/season/${year}/${seriesId}`}>
          {seriesOf(seriesId).name}
        </Link>
      </h3>
      <p>{contract.teamName}</p>
      <Facts
        items={[
          [
            t("debrief.championship"),
            hasResults ? positionText(t, finalPositionOf(championship)) : "–",
          ],
          [t("home.trust"), t("outOf100", { value: trustOf(championship) })],
          next !== undefined && [
            t("home.nextRace"),
            dateText(i18n.language, next.date, "short"),
          ],
          isClosed(championship) && [
            t("season.average"),
            average(championship),
          ],
          [t("home.target"), t("averageTarget", { target: contract.target })],
        ]}
      />
    </li>
  );
};

const Mail = ({ state, onSend }: Pick<ScreenProps, "state" | "onSend">) => {
  const { t, i18n } = useTranslation();
  const { messages, year } = state.career;
  // Past years leave the list once read
  const shown = messages
    .filter((message) => !message.read || message.year === year.number)
    .toReversed();
  return (
    <section className={styles.block}>
      <h2>{t("home.mail")}</h2>
      {shown.length === 0 && <p>{t("home.noMail")}</p>}
      <ul className={styles.mail}>
        {shown.map((message) => {
          const { id, read, seriesId, round } = message;
          return (
            <li key={id}>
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
                {mailText(t, i18n.language, message)}
              </p>
              {!read && (
                <button
                  onClick={() =>
                    void onSend({ type: "mark-read", messageId: id })
                  }
                >
                  {t("home.markRead")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export const Home = (props: ScreenProps) => {
  const { t } = useTranslation();
  const money = useMoney();
  const { career } = props.state;
  const { number, championships } = career.year;
  const balance = balanceOf(career);
  const last = lastRaceOf(career.year);
  const shown = nextRaceOf(career.year)?.championship ?? last?.championship;

  return (
    <>
      <div className={styles.flag} aria-hidden="true">
        {Array.from({ length: ROUNDS }, (_, index) => (
          <span
            key={index}
            className={`${styles.column} ${shown?.rounds[index]?.status === "done" ? styles.done : ""}`}
          />
        ))}
      </div>
      <NextStep {...props} />
      {last && <LastResult race={last} balance={balance} />}
      {championships.length > 0 && (
        <section className={styles.block}>
          <h2>{t("championships")}</h2>
          <ul className={styles.championships}>
            {championships.map((championship) => (
              <ChampionshipBlock
                key={championship.seriesId}
                championship={championship}
                year={number}
              />
            ))}
          </ul>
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
        <Mail state={props.state} onSend={props.onSend} />
      </div>
    </>
  );
};
