import { useRouteError } from "react-router";
import styles from "./RouteError.module.css";

/**
 * Catches a page's render error inside the shell, so the alarm stream, audio
 * and wake lock in AppShell keep running while one page is broken.
 */
export function RouteError() {
  const error = useRouteError();
  console.error("A page failed to render", error);

  return (
    <div className={styles.page} role="alert">
      <h1 className={styles.title}>Something went wrong on this page</h1>
      <p className={styles.text}>The alarm is still running. Reloading usually fixes this.</p>
      <button
        type="button"
        className={styles.reload}
        onClick={() => {
          window.location.reload();
        }}
      >
        Reload
      </button>
    </div>
  );
}
