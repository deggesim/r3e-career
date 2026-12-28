import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { missingTexts } from "../../shared/texts";
import type { ScreenProps } from "../screen";
import { CarPicker } from "./CarPicker";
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

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onSend({ type: "change-ownership", ownedCarIds, ownedTrackIds });
  };

  return (
    <form className={styles.form} onSubmit={submit}>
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
          <button className="primary" disabled={missing.length > 0}>
            {t("owned.save")}
          </button>
        </div>
      </div>
    </form>
  );
};
