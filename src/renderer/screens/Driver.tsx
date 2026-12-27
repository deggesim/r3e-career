import { texts } from "../../shared/texts";
import { Facts } from "../components/Facts";
import type { ScreenProps } from "../screen";
import styles from "./Season.module.css";

export const Driver = ({ state, onSend, onOpen }: ScreenProps) => {
  const { driverName, reputation, history, season } = state.career;
  const positions = history.map(({ finalPosition }) => finalPosition);
  const targetsMet = history.filter(
    ({ finalPosition, contract }) => finalPosition <= contract.target,
  );

  const startNextSeason = async () => {
    if (await onSend({ type: "start-next-season" })) onOpen("contracts");
  };

  return (
    <>
      <h1>{driverName}</h1>
      <Facts items={[[texts.driver.reputation, texts.outOf100(reputation)]]} />
      <p>{texts.driver.reputationHelp}</p>
      <section className={styles.block}>
        <h2>{texts.driver.totals}</h2>
        <Facts
          items={[
            [texts.driver.seasons, history.length],
            [
              texts.driver.titles,
              positions.filter((position) => position === 1).length,
            ],
            [texts.driver.targets, targetsMet.length],
            [
              texts.driver.best,
              positions.length > 0
                ? texts.position(Math.min(...positions))
                : texts.driver.none,
            ],
          ]}
        />
      </section>
      <section className={styles.block}>
        <h2>{texts.driver.history}</h2>
        {history.length === 0 ? (
          <p>{texts.driver.noHistory}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">{texts.driver.season}</th>
                <th scope="col">{texts.driver.team}</th>
                <th scope="col">{texts.driver.level}</th>
                <th scope="col">{texts.driver.target}</th>
                <th scope="col">{texts.driver.result}</th>
                <th scope="col">{texts.driver.trust}</th>
                <th scope="col">{texts.driver.reputation}</th>
              </tr>
            </thead>
            <tbody>
              {history.toReversed().map((past) => (
                <tr key={past.number}>
                  <td>{past.number}</td>
                  <td>{past.contract.teamName}</td>
                  <td>{past.aiLevel}</td>
                  <td>{texts.topTarget(past.contract.target)}</td>
                  <td>{texts.position(past.finalPosition)}</td>
                  <td>{past.trust}</td>
                  <td>{past.reputationAfter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <div className="actions">
        {season.phase === "finished" && (
          <button className="primary" onClick={() => void startNextSeason()}>
            {texts.home.nextSeason(season.number + 1)}
          </button>
        )}
        <button onClick={() => onOpen("new-career")}>
          {texts.driver.newCareer}
        </button>
      </div>
    </>
  );
};
