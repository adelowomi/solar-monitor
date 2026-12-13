import { useId, useState } from "react";
import styles from "./fields.module.css";

interface RecipientsFieldProps {
  recipients: string[];
  onChange: (recipients: string[]) => void;
}

// Holds the raw text so a trailing comma survives while typing the next address.
export function RecipientsField({ recipients, onChange }: RecipientsFieldProps) {
  const [text, setText] = useState(() => recipients.join(", "));
  const inputId = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        Recipient emails
      </label>
      <input
        id={inputId}
        type="text"
        className={styles.wideInput}
        value={text}
        placeholder="you@example.com, partner@example.com"
        onChange={(event) => {
          setText(event.target.value);
          onChange(
            event.target.value
              .split(",")
              .map((address) => address.trim())
              .filter((address) => address.length > 0),
          );
        }}
      />
    </div>
  );
}
