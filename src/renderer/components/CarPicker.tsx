import { memo } from "react";
import { useTranslation } from "react-i18next";
import type { CareerCatalog, CatalogSeries } from "../../core/catalog";
import { ALL_LEVELS, seriesOf } from "../../core/series";
import { Icon } from "./Icon";
import styles from "./Picker.module.css";

export type PickerProps = {
  catalog: CareerCatalog;
  owned: number[];
  onChange: (owned: number[]) => void;
};

type Car = { id: number; name: string };

const carsOf = ({ seats }: CatalogSeries): Car[] => [
  ...new Map(
    seats.map(({ carId, carName }) => [carId, { id: carId, name: carName }]),
  ).values(),
];

/** Ticks or unticks these cars, and leaves the others as they are. */
const change = (owned: number[], cars: Car[], isOwned: boolean): number[] => {
  const ids = new Set(cars.map(({ id }) => id));
  const others = owned.filter((id) => !ids.has(id));
  return isOwned ? [...others, ...ids] : others;
};

const SeriesRow = ({
  name,
  cars,
  owned,
  onChange,
}: {
  name: string;
  cars: Car[];
} & Omit<PickerProps, "catalog">) => {
  const { t } = useTranslation();
  const count = cars.filter(({ id }) => owned.includes(id)).length;
  const countText = t("owned.count", { owned: count, total: cars.length });
  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={count === cars.length}
          ref={(box) => {
            if (box) box.indeterminate = count > 0 && count < cars.length;
          }}
          onChange={(event) =>
            onChange(change(owned, cars, event.target.checked))
          }
        />
        {name}
      </label>
      {cars.length > 1 && (
        <details className={styles.cars}>
          <summary aria-label={`${name}: ${countText}`}>{countText}</summary>
          <ul>
            {cars.map((car) => (
              <li key={car.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={owned.includes(car.id)}
                    onChange={(event) =>
                      onChange(change(owned, [car], event.target.checked))
                    }
                  />
                  {car.name}
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
};

/** The cars of 79 series: `memo` keeps them still while the player types elsewhere in the form. */
export const CarPicker = memo(({ catalog, owned, onChange }: PickerProps) => {
  const { t } = useTranslation();
  return (
    <fieldset className={styles.picker}>
      <legend>
        <h2>{t("owned.cars")}</h2>
      </legend>
      <p className={styles.help}>{t("owned.carsHelp")}</p>
      {ALL_LEVELS.map((level) => {
        const rows = catalog.series
          .filter(({ id }) => seriesOf(id).level === level)
          .map((series) => ({ id: series.id, cars: carsOf(series) }));
        const all = rows.flatMap(({ cars }) => cars);
        const name = t("level", { level });
        return (
          rows.length > 0 && (
            <fieldset key={level} className={styles.level}>
              <legend>{name}</legend>
              <div className={styles.quick}>
                {(["all", "none"] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    aria-label={`${t(`owned.${choice}`)}: ${name}`}
                    onClick={() =>
                      onChange(change(owned, all, choice === "all"))
                    }
                  >
                    <Icon
                      name={choice === "all" ? "check2-square" : "square"}
                    />
                    {t(`owned.${choice}`)}
                  </button>
                ))}
              </div>
              <ul className={styles.list}>
                {rows.map(({ id, cars }) => (
                  <SeriesRow
                    key={id}
                    name={seriesOf(id).name}
                    cars={cars}
                    owned={owned}
                    onChange={onChange}
                  />
                ))}
              </ul>
            </fieldset>
          )
        );
      })}
    </fieldset>
  );
});
CarPicker.displayName = "CarPicker";
