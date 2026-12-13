import { Save } from "lucide-react";
import { ErrorNotice } from "../../shared/ui/Notice";
import styles from "./SaveBar.module.css";

interface SaveBarProps {
  isSaving: boolean;
  isDisabled?: boolean;
  error: string | null;
  onSave: () => void;
}

export function SaveBar({ isSaving, isDisabled = false, error, onSave }: SaveBarProps) {
  return (
    <div className={styles.bar}>
      <button type="button" className={styles.button} disabled={isSaving || isDisabled} onClick={onSave}>
        <Save size={14} aria-hidden="true" />
        {isSaving ? "Saving…" : "Save"}
      </button>
      {error ? <ErrorNotice message={error} /> : null}
    </div>
  );
}
