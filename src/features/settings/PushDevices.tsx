import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Smartphone, Trash2 } from "lucide-react";
import {
  deleteApiEventsPushSubscribeMutation,
  getApiEventsPushDevicesOptions,
} from "../../lib/api/@tanstack/react-query.gen";
import { describeLoadError } from "../../shared/api/describeLoadError";
import { ErrorNotice, LoadingNotice } from "../../shared/ui/Notice";
import styles from "./PushDevices.module.css";

function firstNonBlank(...candidates: (string | null | undefined)[]): string | null {
  return candidates.find((candidate): candidate is string => (candidate?.trim() ?? "") !== "") ?? null;
}

export function PushDevices() {
  const queryClient = useQueryClient();
  const devicesOptions = getApiEventsPushDevicesOptions();
  const devicesQuery = useQuery(devicesOptions);
  const revoke = useMutation({
    ...deleteApiEventsPushSubscribeMutation(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: devicesOptions.queryKey }),
  });

  return (
    <div className={styles.devices}>
      <h3 className={styles.title}>Push devices</h3>
      <p className={styles.note}>
        Devices registered to receive a push notification when no tab is armed to sound the siren directly.
      </p>
      {devicesQuery.isError ? <ErrorNotice message={describeLoadError(devicesQuery.error)} /> : null}
      {revoke.isError ? <ErrorNotice message={describeLoadError(revoke.error)} /> : null}
      {devicesQuery.isPending ? <LoadingNotice /> : null}
      {devicesQuery.data?.length === 0 ? <p className={styles.note}>No devices registered yet.</p> : null}
      {devicesQuery.data && devicesQuery.data.length > 0 ? (
        <ul className={styles.list}>
          {devicesQuery.data.map((device) => {
            const name = firstNonBlank(device.label, device.userAgent) ?? "Unknown device";
            return (
              <li key={device.endpoint} className={styles.row}>
                <Smartphone size={16} aria-hidden="true" className={styles.icon} />
                <div className={styles.text}>
                  <span className={styles.name}>{name}</span>
                  <span className={styles.seen}>Last seen {new Date(device.lastSeenAt).toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  className={styles.revoke}
                  aria-label={`Revoke push access for ${name}`}
                  disabled={revoke.isPending}
                  onClick={() => {
                    revoke.mutate({ query: { endpoint: device.endpoint } });
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Revoke
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
