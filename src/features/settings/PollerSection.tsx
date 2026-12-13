import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Save } from "lucide-react";
import { useId, useState } from "react";
import {
  getApiV1PollerStatusOptions,
  postApiV1PollerCredentialsMutation,
  postApiV1PollerRefreshMutation,
} from "../../lib/api/@tanstack/react-query.gen";
import { describeLoadError } from "../../shared/api/describeLoadError";
import { selectData } from "../../shared/api/envelope";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { POLLER_SECTION } from "./settingsSections";
import { ErrorNotice, LoadingNotice, SuccessNotice } from "../../shared/ui/Notice";
import styles from "./PollerSection.module.css";

function orDash(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "—" : String(value);
}

export function PollerSection() {
  const queryClient = useQueryClient();
  const statusOptions = getApiV1PollerStatusOptions();
  const statusQuery = useQuery({ ...statusOptions, select: selectData });
  const [typedAccount, setTypedAccount] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const accountInputId = useId();
  const passwordInputId = useId();

  const saveCredentials = useMutation({
    ...postApiV1PollerCredentialsMutation(),
    onSuccess: (reply) => {
      queryClient.setQueryData(statusOptions.queryKey, reply);
      setPassword("");
    },
  });
  const refresh = useMutation({
    ...postApiV1PollerRefreshMutation(),
    onSuccess: (reply) => {
      queryClient.setQueryData(statusOptions.queryKey, reply);
    },
  });

  const status = statusQuery.data;
  const account = typedAccount ?? status?.account ?? "";

  return (
    <GroupPanel title={POLLER_SECTION.title} anchorId={POLLER_SECTION.anchorId}>
      {statusQuery.isError ? <ErrorNotice message={describeLoadError(statusQuery.error)} /> : null}
      {statusQuery.isPending ? <LoadingNotice /> : null}
      {status ? (
        <>
          <dl className={styles.status}>
            <dt>Configured</dt>
            <dd>{status.credentialsConfigured ? "Yes" : "No"}</dd>
            <dt>Account</dt>
            <dd>{orDash(status.account)}</dd>
            <dt>Station</dt>
            <dd>{orDash(status.stationName)}</dd>
            <dt>Device</dt>
            <dd>{orDash(status.deviceName)}</dd>
            <dt>Installed (Siseli)</dt>
            <dd>{status.installedCapacityKwp === null || status.installedCapacityKwp === undefined ? "—" : `${String(status.installedCapacityKwp)} kWp`}</dd>
            <dt>Last login</dt>
            <dd>{orDash(status.lastLoginAt)}</dd>
            <dt>Last poll</dt>
            <dd>{orDash(status.lastPollAt)}</dd>
            <dt>Last error</dt>
            <dd className={status.lastPollError ? styles.problem : undefined}>{orDash(status.lastPollError)}</dd>
            <dt>Interval</dt>
            <dd>{String(status.pollIntervalSeconds)} s</dd>
          </dl>
          <button
            type="button"
            className={styles.button}
            disabled={refresh.isPending}
            onClick={() => {
              refresh.mutate({});
            }}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {refresh.isPending ? "Polling…" : "Trigger poll now"}
          </button>
          {refresh.isError ? <ErrorNotice message={describeLoadError(refresh.error)} /> : null}
          {refresh.isSuccess ? <SuccessNotice message="Poll triggered." /> : null}
        </>
      ) : null}

      <p className={styles.note}>
        Siseli credentials are stored encrypted (AES-GCM) on the API. Updating them clears the cached station and
        device IDs so they resolve again.
      </p>
      <div className={fieldStyles.field}>
        <label htmlFor={accountInputId} className={fieldStyles.label}>
          Siseli account
        </label>
        <input
          id={accountInputId}
          type="text"
          autoComplete="off"
          className={fieldStyles.input}
          value={account}
          onChange={(event) => {
            setTypedAccount(event.target.value);
          }}
        />
      </div>
      <div className={fieldStyles.field}>
        <label htmlFor={passwordInputId} className={fieldStyles.label}>
          Siseli password
        </label>
        <input
          id={passwordInputId}
          type="password"
          autoComplete="off"
          className={fieldStyles.input}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
      </div>
      <button
        type="button"
        className={styles.button}
        disabled={saveCredentials.isPending || !account || !password}
        onClick={() => {
          saveCredentials.mutate({ body: { account, password } });
        }}
      >
        <Save size={14} aria-hidden="true" />
        {saveCredentials.isPending ? "Saving…" : "Save credentials"}
      </button>
      {saveCredentials.isError ? <ErrorNotice message={describeLoadError(saveCredentials.error)} /> : null}
      {saveCredentials.isSuccess ? <SuccessNotice message="Credentials saved. Poll triggered." /> : null}
    </GroupPanel>
  );
}
