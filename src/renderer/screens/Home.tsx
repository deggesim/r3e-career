import type { CareerFile } from "../../core/career";
import { RENEWAL_TRUST, termsOf } from "../../core/rules";
import {
  balanceOf,
  debriefsOf,
  nextRoundOf,
  standingsOf,
  trustOf,
  wasDebtCleared,
} from "../../core/season";
import { CLIO_CUP } from "../../core/series";
import type { ReadyState } from "../../shared/contracts";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import {
  debriefReason,
  mailText,
  percentText,
  positionText,
  signed,
} from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Standings } from "../components/Standings";
import { layoutOf, seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import { useMoney } from "../useMoney";
import styles from "./Home.module.css";

/** What to copy into RaceRoom's menu when the app could not start the race. */
const Checklist = ({ state: { career, catalog } }: { state: ReadyState }) => {
  const { t } = useTranslation();
  const { season, raceMinutes } = career;
  const { contract } = season;
  const round = season.rounds[nextRoundOf(season)];
  if (!contract || !round) return null;
  const { track, layout } = layoutOf(catalog, round.layoutId, t);
  const number = seatOf(catalog, contract.liveryId)?.number;
  const minutes = (value: number) => t("setup.minutes", { minutes: value });
  return (
    <Facts
      items={[
        [t("setup.track"), [track, layout].filter(Boolean).join(", ")],
        [t("setup.car"), catalog.seriesName],
        [
          t("setup.livery"),
          [number, contract.teamName].filter(Boolean).join(" "),
        ],
        [t("setup.level"), season.aiLevel],
        [t("setup.opponents"), catalog.seats.length - 1],
        [t("setup.practice"), minutes(CLIO_CUP.practiceMinutes)],
        [t("setup.qualifying"), minutes(CLIO_CUP.qualifyingMinutes)],
        [t("setup.race"), minutes(raceMinutes)],
      ]}
    />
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

const NextRace = ({ state, onSend }: ScreenProps) => {
  const { t } = useTranslation();
  const { career, catalog, launch, doubtfulResult } = state;
  const { season, raceMinutes } = career;
  const index = nextRoundOf(season);
  const round = season.rounds[index];
  if (!round || season.aiLevel === undefined) return null;
  const { track, layout } = layoutOf(catalog, round.layoutId, t);

  return (
    <>
      <p className={styles.round}>
        {t("home.round", {
          round: index + 1,
          rounds: season.rounds.length,
        })}
      </p>
      <h1>{track}</h1>
      <p className={styles.layout}>{layout}</p>
      <p>
        {t("home.sessions", {
          race: raceMinutes,
          practice: CLIO_CUP.practiceMinutes,
          qualifying: CLIO_CUP.qualifyingMinutes,
          level: season.aiLevel,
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
          {launch === "guided" && <Checklist state={state} />}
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
const NextStep = ({ state, onSend }: ScreenProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { season, history } = state.career;
  if (season.phase === "offers")
    return (
      <>
        <h1>{t("home.offersTitle", { season: season.number })}</h1>
        <p>
          {t("home.offers", {
            // A seat for sale is not a team that wants the driver
            count: season.offers.filter(({ price }) => price === undefined)
              .length,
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
  if (season.phase === "finished") {
    const { finalPosition, contract } = history.at(-1)!;
    return (
      <>
        <h1>{t("home.finishedTitle", { season: season.number })}</h1>
        <p>
          {t("home.finished", {
            position: finalPosition,
            team: contract.teamName,
          })}
        </p>
        {wasDebtCleared(state.career) && <p>{t("money.debtCleared")}</p>}
        <div className="actions">
          <button
            className="primary"
            onClick={() => void onSend({ type: "start-next-season" })}
          >
            {t("home.nextSeason", { season: season.number + 1 })}
          </button>
          <button onClick={() => void navigate("/season")}>
            {t("home.seeSummary")}
          </button>
        </div>
      </>
    );
  }
  if (season.aiLevel === undefined)
    return (
      <>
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
  return <NextRace state={state} onSend={onSend} />;
};

/** What the last race changed, for a player who comes back from the game. */
const LastResult = ({ career }: { career: CareerFile }) => {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const { season } = career;
  const debriefs = debriefsOf(season);
  const last = debriefs.at(-1);
  const { contract } = season;
  if (!last || !contract) return null;
  const {
    position,
    trustChange,
    trust,
    money: { salary, prize, repairs },
  } = last;
  const placeAfter = (races: number) =>
    standingsOf({ ...season, rounds: season.rounds.slice(0, races) }).findIndex(
      ({ liveryId }) => liveryId === contract.liveryId,
    ) + 1;
  const now = placeAfter(debriefs.length);
  const movedFrom = (before: number) =>
    t(before === now ? "debrief.same" : "debrief.moved", {
      before,
      after: now,
    });

  return (
    <section className={styles.block}>
      <h2>{t("debrief.title", { round: debriefs.length })}</h2>
      <Facts
        items={[
          [t("debrief.result"), positionText(t, position)],
          [t("debrief.trust"), `${signed(trustChange)} → ${trust}`],
          [
            t("debrief.championship"),
            // Before the first race there were no standings
            debriefs.length === 1
              ? positionText(t, now)
              : movedFrom(placeAfter(debriefs.length - 1)),
          ],
        ]}
      />
      <p>{debriefReason(t, contract.target, position, trustChange)}</p>
      <Facts
        items={[
          [t("money.salary"), money(salary, true)],
          [t("money.prize"), money(prize, true)],
          ...(repairs
            ? [
                [t("money.repairs"), money(-repairs.paid, true)] satisfies [
                  string,
                  string,
                ],
              ]
            : []),
          [t("money.balance"), money(balanceOf(career))],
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

const Mail = ({ state, onSend }: ScreenProps) => {
  const { t } = useTranslation();
  const { messages, season } = state.career;
  // Old seasons leave the list once read
  const shown = messages
    .filter((message) => !message.read || message.season === season.number)
    .toReversed();
  return (
    <section className={styles.block}>
      <h2>{t("home.mail")}</h2>
      {shown.length === 0 && <p>{t("home.noMail")}</p>}
      <ul className={styles.mail}>
        {shown.map((message) => {
          const { id, read, season: number, round } = message;
          return (
            <li key={id}>
              <p className={styles.from}>
                {round === undefined
                  ? t("mailFrom.season", { season: number })
                  : t("mailFrom.round", { season: number, round: round + 1 })}
              </p>
              <p className={read ? undefined : styles.unread}>
                {mailText(t, message)}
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
  const { career, catalog } = props.state;
  const { season } = career;
  const hasResults = season.rounds.some(({ status }) => status === "done");

  return (
    <>
      <div className={styles.flag} aria-hidden="true">
        {season.rounds.map(({ status }, index) => (
          <span
            key={index}
            className={`${styles.column} ${status === "done" ? styles.done : ""}`}
          />
        ))}
      </div>
      <NextStep {...props} />
      <LastResult career={career} />
      {season.contract && (
        <section className={styles.block}>
          <h2>{season.contract.teamName}</h2>
          <Facts
            items={[
              [
                t("home.target"),
                t("topTarget", { target: season.contract.target }),
              ],
              [t("home.trust"), t("outOf100", { value: trustOf(season) })],
              [t("money.balance"), money(balanceOf(career))],
            ]}
          />
          <p>{t("home.renewal", { trust: RENEWAL_TRUST })}</p>
        </section>
      )}
      <div className={styles.columns}>
        {hasResults && (
          <section className={styles.block}>
            <h2>{t("home.standings")}</h2>
            <Standings career={career} catalog={catalog} nearby />
          </section>
        )}
        <Mail state={props.state} onSend={props.onSend} />
      </div>
    </>
  );
};
