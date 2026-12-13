import { useId } from "react";
import styles from "./fields.module.css";

interface ToggleFieldProps {
  label: string;
  hint?: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

export function ToggleField({ label, hint, isChecked, onChange }: ToggleFieldProps) {
  const inputId = useId();
  const hintId = useId();
  return (
    <div className={styles.field}>
      <div className={styles.text}>
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
        {hint ? (
          <span id={hintId} className={styles.hint}>
            {hint}
          </span>
        ) : null}
      </div>
      <input
        id={inputId}
        type="checkbox"
        className={styles.checkbox}
        aria-describedby={hint ? hintId : undefined}
        checked={isChecked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
    </div>
  );
}
