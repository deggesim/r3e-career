import { AI_LEVEL, isAiTooStrong } from "../../core/rules";
import { debriefsOf, nextRoundOf } from "../../core/season";
import type { ReadyState } from "../../shared/contracts";
import { texts } from "../../shared/texts";
import { Facts } from "../components/Facts";
import { Standings } from "../components/Standings";
import { layoutOf } from "../lookup";
import type { ScreenProps } from "../screen";
import styles from "./Season.module.css";

const Summary = ({ state: { career } }: { state: ReadyState }) => {
  const summary = career.history.at(-1);
  if (career.season.phase !== "finished" || !summary) return null;
  const { contract, aiLevel, finalPosition, trust, reputationAfter } = summary;
  return (
    <section className={styles.block}>
      <h2>{texts.season.summary}</h2>
      <Facts
        items={[
          [texts.season.final, texts.position(finalPosition)],
          [texts.season.target, texts.topTarget(contract.target)],
          [texts.season.trustAtEnd, texts.outOf100(trust)],
          [texts.season.reputation, texts.outOf100(reputationAfter)],
        ]}
      />
      {isAiTooStrong(contract.target, finalPosition) &&
        aiLevel > AI_LEVEL.min && <p>{texts.season.lowerLevel(aiLevel)}</p>}
    </section>
  );
};

export const Season = ({ state }: Pick<ScreenProps, "state">) => {
  const { career, catalog } = state;
  const { season } = career;
  const debriefs = debriefsOf(season);
  const next = nextRoundOf(season);

  return (
    <>
      <h1>{texts.season.title(season.number)}</h1>
      <Summary state={state} />
      <section className={styles.block}>
        <h2>{texts.season.calendar}</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">{texts.season.round}</th>
              <th scope="col">{texts.season.track}</th>
              <th scope="col">{texts.season.result}</th>
              <th scope="col">{texts.season.trust}</th>
            </tr>
          </thead>
          <tbody>
            {season.rounds.map(({ layoutId, status }, index) => {
              const { track, layout } = layoutOf(catalog, layoutId);
              const debrief = debriefs[index];
              return (
                <tr key={index} aria-current={index === next || undefined}>
                  <td>{index + 1}</td>
                  <td>{[track, layout].filter(Boolean).join(", ")}</td>
                  <td>
                    {debrief && texts.position(debrief.position)}
                    {index === next &&
                      (status === "awaiting-result"
                        ? texts.season.waiting
                        : texts.season.next)}
                  </td>
                  <td>{debrief && texts.signed(debrief.trustChange)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className={styles.block}>
        <h2>{texts.season.standings}</h2>
        {debriefs.length > 0 ? (
          <Standings career={career} catalog={catalog} />
        ) : (
          <p>{texts.season.noStandings}</p>
        )}
      </section>
    </>
  );
};
