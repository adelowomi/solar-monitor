import type { AlarmStatus } from "../../shared/alertEvent";
import styles from "./AlarmPill.module.css";

interface AlarmPillProps {
  status: AlarmStatus;
  isPushUnavailable: boolean;
  onArm: () => void;
  onTest: () => void;
}

const PUSH_WARNING = "Push unavailable — you'll only be alerted while this tab is open";

const COPY: Record<AlarmStatus, string> = {
  armed: "Alarm armed on this computer",
  armed_reconnecting: "Alarm armed · reconnecting",
  needs_gesture: "Alarm off — click anywhere to re-arm",
  never_armed: "Enable alarm",
};

export function AlarmPill({ status, isPushUnavailable, onArm, onTest }: AlarmPillProps) {
  const isArmed = status === "armed" || status === "armed_reconnecting";

  return (
    <div className={styles.wrapper}>
      {isArmed ? (
        <span className={styles.pill} data-status={status} role="status">
          <span className={styles.pulse} aria-hidden="true" />
          {COPY[status]}
          <button type="button" className={styles.test} onClick={onTest}>
            Test
          </button>
        </span>
      ) : (
        <button type="button" className={styles.pill} data-status={status} onClick={onArm}>
          <span className={styles.pulse} aria-hidden="true" />
          {COPY[status]}
        </button>
      )}
      {isPushUnavailable && <p className={styles.warning}>{PUSH_WARNING}</p>}
    </div>
  );
}
