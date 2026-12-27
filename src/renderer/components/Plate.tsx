import styles from "./Plate.module.css";

/** The car's number. Nothing when the car is no longer in the game. */
export const Plate = ({ number }: { number?: string }) =>
  number && <span className={styles.plate}>{number.replace("#", "")}</span>;
