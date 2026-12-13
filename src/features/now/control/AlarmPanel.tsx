import type { AlarmStatus, AlarmSummary } from "../../../shared/alertEvent";
import styles from "./AlarmPanel.module.css";

interface StatusCopy {
  label: string;
  tone: "good" | "warning" | "bad";
}

const STATUS_COPY: Record<AlarmStatus, StatusCopy> = {
  armed: { label: "ARMED", tone: "good" },
  armed_reconnecting: { label: "RECONNECTING", tone: "warning" },
  needs_gesture: { label: "CLICK ANYWHERE", tone: "warning" },
  never_armed: { label: "NOT ARMED", tone: "bad" },
};

function describePush(pushDeviceCount: number | null): string | null {
  if (pushDeviceCount === null) return null;
  if (pushDeviceCount === 0) return "no phones get push";
  return `${String(pushDeviceCount)} ${pushDeviceCount === 1 ? "phone gets" : "phones get"} push`;
}

function describeSounding(list: string, status: AlarmStatus): string {
  if (list === "") return "No events are set to sound.";
  // Not armed means nothing is sounding yet, so don't read as if it were.
  const isArmed = status === "armed" || status === "armed_reconnecting";
  return isArmed ? `Sounds on: ${list}.` : `Will sound on: ${list} once armed.`;
}

interface AlarmPanelProps {
  summary: AlarmSummary;
}

export function AlarmPanel({ summary }: AlarmPanelProps) {
  const status = STATUS_COPY[summary.status];
  const sounding = summary.soundingEvents.map((type) => type.replaceAll("_", " "));
  const connection = [
    summary.isStreamConnected ? "Stream connected" : "Stream disconnected",
    describePush(summary.pushDeviceCount),
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

  const list = sounding.join(", ");
  const soundingLine = describeSounding(list, summary.status);

  return (
    <section className={styles.panel} aria-labelledby="control-alarm-label">
      <h2 id="control-alarm-label" className={styles.label}>
        <span>ALARM</span>
        <span className={styles.status} data-tone={status.tone}>
          {status.label}
        </span>
      </h2>
      <p className={styles.text}>
        {soundingLine}
        <br />
        {connection}
      </p>
    </section>
  );
}
