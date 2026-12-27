import type { Season } from "../../core/career";
import { RENEWAL_TRUST } from "../../core/rules";
import {
  debriefsOf,
  nextRoundOf,
  standingsOf,
  trustOf,
} from "../../core/season";
import { CLIO_CUP } from "../../core/series";
import type { ReadyState } from "../../shared/contracts";
import { texts } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Standings } from "../components/Standings";
import { layoutOf, seatOf } from "../lookup";
import type { ScreenProps } from "../screen";
import styles from "./Home.module.css";

/** What to copy into RaceRoom's menu when the app could not start the race. */
const Checklist = ({ state: { career, catalog } }: { state: ReadyState }) => {
  const { season, raceMinutes } = career;
  const { contract } = season;
  const round = season.rounds[nextRoundOf(season)];
  if (!contract || !round) return null;
  const { track, layout } = layoutOf(catalog, round.layoutId);
  const number = seatOf(catalog, contract.liveryId)?.number;
  const { minutes } = texts.setup;
  return (
    <Facts
      items={[
        [texts.setup.track, [track, layout].filter(Boolean).join(", ")],
        [texts.setup.car, catalog.seriesName],
        [
          texts.setup.livery,
          [number, contract.teamName].filter(Boolean).join(" "),
        ],
        [texts.setup.level, season.aiLevel],
        [texts.setup.opponents, catalog.seats.length - 1],
        [texts.setup.practice, minutes(CLIO_CUP.practiceMinutes)],
        [texts.setup.qualifying, minutes(CLIO_CUP.qualifyingMinutes)],
        [texts.setup.race, minutes(raceMinutes)],
      ]}
    />
  );
};

const DoubtfulResult = ({
  differences,
  onSend,
}: Pick<ScreenProps, "onSend"> &
  Pick<NonNullable<ReadyState["doubtfulResult"]>, "differences">) => {
  const resolve = (accept: boolean) =>
    void onSend({ type: "resolve-doubtful-result", accept });
  return (
    <div role="alert" className="notice">
      <h2>{texts.doubtful.title}</h2>
      {differences.map((difference) => (
        <p key={difference}>{texts.doubtful.differences[difference]}</p>
      ))}
      <div className="actions">
        <button onClick={() => resolve(true)}>{texts.doubtful.accept}</button>
        <button onClick={() => resolve(false)}>{texts.doubtful.refuse}</button>
      </div>
    </div>
  );
};

const NextRace = ({ state, onSend }: Omit<ScreenProps, "onOpen">) => {
  const { career, catalog, launch, doubtfulResult } = state;
  const { season, raceMinutes } = career;
  const index = nextRoundOf(season);
  const round = season.rounds[index];
  if (!round || season.aiLevel === undefined) return null;
  const { track, layout } = layoutOf(catalog, round.layoutId);

  return (
    <>
      <p className={styles.round}>
        {texts.home.round(index + 1, season.rounds.length)}
      </p>
      <h1>{track}</h1>
      <p className={styles.layout}>{layout}</p>
      <p>
        {texts.home.sessions(
          raceMinutes,
          CLIO_CUP.practiceMinutes,
          CLIO_CUP.qualifyingMinutes,
          season.aiLevel,
        )}
      </p>
      {round.status === "scheduled" ? (
        <div className="actions">
          <button
            className="primary"
            onClick={() => void onSend({ type: "race" })}
          >
            {texts.home.race}
          </button>
        </div>
      ) : (
        <>
          {/* Where the Race button was: a double click must not reach Cancel */}
          <p role="status" className={styles.waiting}>
            {texts.home.waiting}
          </p>
          {doubtfulResult && (
            <DoubtfulResult
              differences={doubtfulResult.differences}
              onSend={onSend}
            />
          )}
          <p>{texts.home[launch ?? "starting"]}</p>
          {launch === "guided" && <Checklist state={state} />}
          <div className="actions">
            <button onClick={() => void onSend({ type: "import-result-file" })}>
              {texts.importResult}
            </button>
            <button onClick={() => void onSend({ type: "cancel-race" })}>
              {texts.home.cancel}
            </button>
          </div>
        </>
      )}
    </>
  );
};

/** The one thing to do now. */
const NextStep = ({ state, onSend, onOpen }: ScreenProps) => {
  const { season, history } = state.career;
  if (season.phase === "offers")
    return (
      <>
        <h1>{texts.home.offersTitle(season.number)}</h1>
        <p>{texts.home.offers(season.offers.length)}</p>
        <div className="actions">
          <button className="primary" onClick={() => onOpen("contracts")}>
            {texts.home.seeOffers}
          </button>
        </div>
      </>
    );
  if (season.phase === "finished") {
    const { finalPosition, contract } = history.at(-1)!;
    return (
      <>
        <h1>{texts.home.finishedTitle(season.number)}</h1>
        <p>{texts.home.finished(finalPosition, contract.teamName)}</p>
        <div className="actions">
          <button
            className="primary"
            onClick={() => void onSend({ type: "start-next-season" })}
          >
            {texts.home.nextSeason(season.number + 1)}
          </button>
          <button onClick={() => onOpen("season")}>
            {texts.home.seeSummary}
          </button>
        </div>
      </>
    );
  }
  if (season.aiLevel === undefined)
    return (
      <>
        <h1>{texts.home.levelTitle}</h1>
        <p>{texts.home.level}</p>
        <div className="actions">
          <button className="primary" onClick={() => onOpen("contracts")}>
            {texts.home.setLevel}
          </button>
        </div>
      </>
    );
  return <NextRace state={state} onSend={onSend} />;
};

/** What the last race changed, for a player who comes back from the game. */
const LastResult = ({ season }: { season: Season }) => {
  const debriefs = debriefsOf(season);
  const last = debriefs.at(-1);
  const { contract } = season;
  if (!last || !contract) return null;
  const { position, trustChange, trust } = last;
  const placeAfter = (races: number) =>
    standingsOf({ ...season, rounds: season.rounds.slice(0, races) }).findIndex(
      ({ liveryId }) => liveryId === contract.liveryId,
    ) + 1;
  const now = placeAfter(debriefs.length);

  return (
    <section className={styles.block}>
      <h2>{texts.debrief.title(debriefs.length)}</h2>
      <Facts
        items={[
          [texts.debrief.result, texts.position(position)],
          [texts.debrief.trust, `${texts.signed(trustChange)} → ${trust}`],
          [
            texts.debrief.championship,
            // Before the first race there were no standings
            debriefs.length === 1
              ? texts.position(now)
              : texts.debrief.moved(placeAfter(debriefs.length - 1), now),
          ],
        ]}
      />
      <p>{texts.debrief.reason(contract.target, position, trustChange)}</p>
    </section>
  );
};

const Mail = ({ state, onSend }: Omit<ScreenProps, "onOpen">) => {
  const { messages, season } = state.career;
  // Old seasons leave the list once read
  const shown = messages
    .filter((message) => !message.read || message.season === season.number)
    .toReversed();
  return (
    <section className={styles.block}>
      <h2>{texts.home.mail}</h2>
      {shown.length === 0 && <p>{texts.home.noMail}</p>}
      <ul className={styles.mail}>
        {shown.map(({ id, kind, params, read, season: number, round }) => (
          <li key={id}>
            <p className={styles.from}>{texts.mailFrom(number, round)}</p>
            <p className={read ? undefined : styles.unread}>
              {texts.mail[kind](params)}
            </p>
            {!read && (
              <button
                onClick={() =>
                  void onSend({ type: "mark-read", messageId: id })
                }
              >
                {texts.home.markRead}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export const Home = (props: ScreenProps) => {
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
      <LastResult season={season} />
      {season.contract && (
        <section className={styles.block}>
          <h2>{season.contract.teamName}</h2>
          <Facts
            items={[
              [texts.home.target, texts.topTarget(season.contract.target)],
              [texts.home.trust, texts.outOf100(trustOf(season))],
            ]}
          />
          <p>{texts.home.renewal(RENEWAL_TRUST)}</p>
        </section>
      )}
      <div className={styles.columns}>
        {hasResults && (
          <section className={styles.block}>
            <h2>{texts.home.standings}</h2>
            <Standings career={career} catalog={catalog} nearby />
          </section>
        )}
        <Mail state={props.state} onSend={props.onSend} />
      </div>
    </>
  );
};
