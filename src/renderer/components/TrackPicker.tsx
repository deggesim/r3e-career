import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { PickerProps } from "./CarPicker";
import { Icon } from "./Icon";
import styles from "./Picker.module.css";

export const TrackPicker = memo(
  ({ catalog: { tracks }, owned, onChange }: PickerProps) => {
    const { t } = useTranslation();
    return (
      <fieldset className={styles.picker}>
        <legend>
          <h2>{t("owned.tracks")}</h2>
        </legend>
        <p className={styles.help}>{t("owned.tracksHelp")}</p>
        <div className={`${styles.level} ${styles.quick}`}>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => onChange(tracks.map(({ id }) => id))}
          >
            <Icon name="check2-square" />
            {t("owned.all")}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => onChange([])}
          >
            <Icon name="square" />
            {t("owned.none")}
          </button>
        </div>
        <ul className={styles.list}>
          {tracks.map(({ id, name }) => (
            <li key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={owned.includes(id)}
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...owned, id]
                        : owned.filter((ownedId) => ownedId !== id),
                    )
                  }
                />
                {name}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    );
  },
);
TrackPicker.displayName = "TrackPicker";
