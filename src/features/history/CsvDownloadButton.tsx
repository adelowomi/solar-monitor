import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { getApiV1ExportDaysCsv } from "../../lib/api/sdk.gen";
import type { DateRange } from "./dateRange";
import { describeLoadError } from "../../shared/api/describeLoadError";
import styles from "./CsvDownloadButton.module.css";

// Revoking straight after click() can cancel the download in some browsers.
const REVOKE_DELAY_MS = 1000;

async function downloadDaysCsv(range: DateRange): Promise<void> {
  const { data } = await getApiV1ExportDaysCsv({ query: range, parseAs: "blob", throwOnError: true });
  // The API key travels as a header, which a plain link cannot send, so the file is saved from a blob.
  const objectUrl = URL.createObjectURL(data);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `sunhouse-days-${range.from}-to-${range.to}.csv`;
    link.click();
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, REVOKE_DELAY_MS);
  }
}

export function CsvDownloadButton({ range }: { range: DateRange }) {
  const download = useMutation({ mutationFn: downloadDaysCsv });
  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        disabled={download.isPending}
        onClick={() => {
          download.mutate(range);
        }}
      >
        <Download size={14} aria-hidden="true" />
        {download.isPending ? "Downloading…" : "Download CSV"}
      </button>
      {download.isError ? (
        <p className={styles.error} role="alert">
          {describeLoadError(download.error)}
        </p>
      ) : null}
    </div>
  );
}
