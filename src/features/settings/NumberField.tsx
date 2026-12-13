import { useId, useState } from "react";
import styles from "./fields.module.css";

interface NumberFieldProps {
  label: string;
  hint?: string;
  unit?: string;
  value: number;
  onChange: (value: number) => void;
  /** Called as the text becomes valid or invalid, so the group can block its Save. */
  onValidityChange?: (isValid: boolean) => void;
}

interface TypedText {
  text: string;
  /** The value prop this text was typed against; a different value means it was replaced from outside. */
  forValue: number;
}

function parseNumber(text: string): number | null {
  if (text.trim() === "") return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function NumberField({ label, hint, unit, value, onChange, onValidityChange }: NumberFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  // The raw text is kept so an emptied field stays empty rather than snapping to 0.
  const [typed, setTyped] = useState<TypedText | null>(null);
  const activeText = typed?.forValue === value ? typed.text : null;
  const isInvalid = activeText !== null && parseNumber(activeText) === null;
  const shownText = activeText ?? (Number.isFinite(value) ? String(value) : "");
  const describedBy = [hint ? hintId : null, isInvalid ? errorId : null].filter(Boolean).join(" ");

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
          aria-describedby={describedBy || undefined}
          aria-invalid={isInvalid}
          value={shownText}
          onChange={(event) => {
            const text = event.target.value;
            const parsed = parseNumber(text);
            setTyped({ text, forValue: parsed ?? value });
            if (parsed !== null) onChange(parsed);
            onValidityChange?.(parsed !== null);
          }}
        />
        {unit ? <span className={styles.unit}>{unit}</span> : null}
      </div>
      {isInvalid ? (
        <span id={errorId} className={styles.fieldError}>
          Enter a number
        </span>
      ) : null}
    </div>
  );
}
