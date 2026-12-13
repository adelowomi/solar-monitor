import styles from "./Notice.module.css";

export function LoadingNotice() {
  return (
    <p className={styles.loading} role="status">
      Loading…
    </p>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <p className={styles.error} role="alert">
      {message}
    </p>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  return (
    <p className={styles.success} role="status">
      {message}
    </p>
  );
}
