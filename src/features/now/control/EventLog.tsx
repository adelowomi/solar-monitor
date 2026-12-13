import { fmtClock } from "../../../shared/format";
import type { AlertEvent } from "../../../shared/alertEvent";
import styles from "./EventLog.module.css";

interface EventLogProps {
  events: AlertEvent[];
}

export function EventLog({ events }: EventLogProps) {
  const newestFirst = [...events].sort(
    (left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime()
  );

  return (
    <section className={styles.panel} aria-labelledby="control-events-label">
      <h2 id="control-events-label" className={styles.label}>
        <span>EVENTS</span>
        <span>THIS SESSION</span>
      </h2>
      {newestFirst.length === 0 ? (
        <p className={styles.empty}>No alerts since this page opened</p>
      ) : (
        <ol className={styles.log}>
          {newestFirst.map((event) => (
            <li
              key={event.id}
              className={styles.line}
              data-hot={event.type === "load_added" ? "yes" : "no"}
            >
              {fmtClock(new Date(event.occurredAt))} {event.type.toUpperCase()} {event.title}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
