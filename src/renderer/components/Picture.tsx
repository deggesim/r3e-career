import { useState } from "react";
import styles from "./Picture.module.css";

type PictureProps = {
  /** Of a livery, which shows the car in its colours, or of a track layout. */
  id: number;
  kind: "car" | "track";
  /** Next to a title: bigger, from a sharper file. Cars only. */
  isLarge?: boolean;
};

/**
 * A picture from RaceRoom's site: the game's data has only the ids. The newest cars have none,
 * and there is nothing offline, so it always goes next to a text. The policy in
 * `electron.vite.config.ts` allows this address and the one it redirects to.
 */
export const Picture = ({ id, kind, isLarge }: PictureProps) => {
  const [missingId, setMissingId] = useState<number>();
  return (
    <img
      // Without it the old picture stays until the new one arrives
      key={id}
      src={`https://game.raceroom.com/store/image_redirect?id=${id}&size=${isLarge ? "small" : "thumb"}`}
      alt=""
      loading="lazy"
      className={`${styles[isLarge ? "large" : kind]} ${missingId === id ? styles.missing : ""}`}
      onLoad={() => setMissingId(undefined)}
      onError={() => setMissingId(id)}
    />
  );
};
