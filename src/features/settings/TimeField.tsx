import { useId } from "react";
import styles from "./fields.module.css";

interface TimeFieldProps {
  label: string;
  hint?: string;
  /** "HH:mm:ss", or null when the time is switched off. */
  value: string | null;
  /** An optional time can be switched off, which shows an "off" button. */
  isOptional?: boolean;
  onChange: (value: string | null) => void;
}

const MINUTES_LENGTH = 5;

export function TimeField({ label, hint, value, isOptional = false, onChange }: TimeFieldProps) {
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
          type="time"
          className={styles.input}
          aria-describedby={hint ? hintId : undefined}
          value={value ? value.slice(0, MINUTES_LENGTH) : ""}
          onChange={(event) => {
            const picked = event.target.value;
            onChange(picked ? `${picked}:00` : null);
          }}
        />
        {isOptional && value ? (
          <button
            type="button"
            className={styles.offButton}
            aria-label={`Turn off ${label}`}
            onClick={() => {
              onChange(null);
            }}
          >
            off
          </button>
        ) : null}
      </div>
    </div>
  );
}
