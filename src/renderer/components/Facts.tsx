import type { ReactNode } from "react";
import styles from "./Facts.module.css";

/** A row of labelled values. */
export const Facts = ({
  items,
}: {
  items: [label: string, value: ReactNode][];
}) => (
  <dl className={styles.facts}>
    {items.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
