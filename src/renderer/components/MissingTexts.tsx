import styles from "./Picker.module.css";

/** Next to the button that they keep disabled. */
export const MissingTexts = ({ texts }: { texts: string[] }) => (
  <div role="status">
    {texts.map((text) => (
      <p key={text} className={styles.help}>
        {text}
      </p>
    ))}
  </div>
);
