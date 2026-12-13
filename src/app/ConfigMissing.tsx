import { AlertTriangle } from "lucide-react";
import styles from "./ConfigMissing.module.css";

export function ConfigMissing() {
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.heading}>
          <span className={styles.icon}>
            <AlertTriangle size={20} aria-hidden="true" />
          </span>
          <h1 className={styles.title}>Sunhouse — config missing</h1>
        </div>
        <p className={styles.text}>
          Create <code>.env.local</code> at the project root with both of these variables set, then
          restart the dev server.
        </p>
        <pre className={styles.code}>
          {`VITE_SUNHOUSE_API_BASE=https://your-sunhouse-api.example.com
VITE_SUNHOUSE_API_KEY=your-api-key`}
        </pre>
        <p className={styles.hint}>
          See <code>.env.local.example</code> for the template.
        </p>
      </div>
    </div>
  );
}
