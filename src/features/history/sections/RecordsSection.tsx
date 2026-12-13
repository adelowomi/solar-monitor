import { useQuery } from "@tanstack/react-query";
import { getApiV1AnalyticsRecordsOptions } from "../../../lib/api/@tanstack/react-query.gen";
import { selectData } from "../../../shared/api/envelope";
import { ErrorNotice, LoadingNotice } from "../../../shared/ui/Notice";
import { describeLoadError } from "../../../shared/api/describeLoadError";
import stack from "../SectionStack.module.css";
import styles from "./RecordsSection.module.css";

const MAX_FRACTION_DIGITS = 1;

export function RecordsSection() {
  const query = useQuery({ ...getApiV1AnalyticsRecordsOptions(), select: selectData });
  if (query.isPending) return <LoadingNotice />;
  if (query.isError) return <ErrorNotice message={describeLoadError(query.error)} />;
  const data = query.data;

  return (
    <div className={stack.stack}>
      <p className={stack.footnote}>
        Tracking {data.totalDays} day{data.totalDays === 1 ? "" : "s"}
        {data.since ? ` since ${data.since}` : ""}
      </p>
      <ul className={styles.list}>
        {data.records.map((record) => (
          <li key={record.label} className={styles.record}>
            <div>
              <div className={styles.label}>{record.label}</div>
              {record.date ? <div className={styles.date}>{record.date}</div> : null}
            </div>
            <div className={styles.value}>
              {record.value.toLocaleString(undefined, { maximumFractionDigits: MAX_FRACTION_DIGITS })}
              {record.unit ? ` ${record.unit}` : ""}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
