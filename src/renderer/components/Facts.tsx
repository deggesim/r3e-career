import type { ReactNode } from "react";
import styles from "./Facts.module.css";

/** A row of labelled values. A fact that does not apply can be `false`. */
export const Facts = ({
  items,
}: {
  items: ([label: string, value: ReactNode] | false)[];
}) => (
  <dl className={styles.facts}>
    {items
      .filter((item) => item !== false)
      .map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
  </dl>
);
