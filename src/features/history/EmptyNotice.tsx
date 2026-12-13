import styles from "./EmptyNotice.module.css";

export function EmptyNotice() {
  return <p className={styles.empty}>No data yet. Let the poller run a bit longer.</p>;
}
