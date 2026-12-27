import styles from "./Car.module.css";
import { Picture } from "./Picture";
import { Plate } from "./Plate";

type CarProps = {
  liveryId: number;
  number?: string;
};

export const Car = ({ liveryId, number }: CarProps) => (
  <div className={styles.car}>
    <Plate number={number} />
    <Picture id={liveryId} kind="car" />
  </div>
);
