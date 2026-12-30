import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Owned } from "../../core/ownership";
import { missingTexts } from "../../shared/texts";
import type { ScreenProps } from "../screen";
import { CarPicker } from "./CarPicker";
import { Icon } from "./Icon";
import { MissingTexts } from "./MissingTexts";
import styles from "./OwnershipForm.module.css";
import { TrackPicker } from "./TrackPicker";

/** The cars and tracks of the career, to change and save. */
export const OwnershipForm = ({
  state: { career },
  catalog,
  onSend,
}: ScreenProps) => {
  const { t } = useTranslation();
  const [ownedCarIds, setOwnedCarIds] = useState(career.ownedCarIds);
  const [ownedTrackIds, setOwnedTrackIds] = useState(career.ownedTrackIds);
  const missing = missingTexts({ ownedCarIds, ownedTrackIds }, catalog, t);

  const [saved, setSaved] = useState<Owned>();
  // Every change makes a new list
  const isSaved =
    saved?.ownedCarIds === ownedCarIds && saved.ownedTrackIds === ownedTrackIds;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const owned = { ownedCarIds, ownedTrackIds };
    if (await onSend({ type: "change-ownership", ...owned })) setSaved(owned);
  };

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <CarPicker
        catalog={catalog}
        owned={ownedCarIds}
        onChange={setOwnedCarIds}
      />
      <TrackPicker
        catalog={catalog}
        owned={ownedTrackIds}
        onChange={setOwnedTrackIds}
      />
      <div>
        <MissingTexts texts={missing} />
        <div className="actions">
          <button className="btn btn-primary" disabled={missing.length > 0}>
            <Icon name="floppy" />
            {t("owned.save")}
          </button>
          <p role="status" className={styles.saved}>
            {isSaved && t("owned.saved")}
          </p>
        </div>
      </div>
    </form>
  );
};
