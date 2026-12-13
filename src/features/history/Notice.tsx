import { describeLoadError } from "../../shared/api/describeLoadError";
import styles from "./Notice.module.css";

export function LoadingNotice() {
  return (
    <p className={styles.loading} role="status">
      Loading…
    </p>
  );
}

export function ErrorNotice({ error }: { error: unknown }) {
  return (
    <p className={styles.error} role="alert">
      {describeLoadError(error)}
    </p>
  );
}

export function EmptyNotice() {
  return <p className={styles.empty}>No data yet. Let the poller run a bit longer.</p>;
}
