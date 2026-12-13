import { useId } from "react";
import styles from "./fields.module.css";

interface NumberFieldProps {
  label: string;
  hint?: string;
  unit?: string;
  value: number;
  onChange: (value: number) => void;
}

export function NumberField({ label, hint, unit, value, onChange }: NumberFieldProps) {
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
      <div className={styles.control}>
        <input
          id={inputId}
          type="number"
          step="any"
          className={styles.input}
          aria-describedby={hint ? hintId : undefined}
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => {
            onChange(Number.parseFloat(event.target.value || "0"));
          }}
        />
        {unit ? <span className={styles.unit}>{unit}</span> : null}
      </div>
    </div>
  );
}
