import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { postApiV1PhoneAlarmsTestMutation } from "../../lib/api/@tanstack/react-query.gen";
import { ErrorNotice, LoadingNotice, SuccessNotice } from "../../shared/ui/Notice";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { describePhoneAlarmError } from "./phoneAlarmErrors";
import styles from "./PhoneAlarmsSection.module.css";
import { PhoneRecipients } from "./PhoneRecipients";
import { SaveBar } from "./SaveBar";
import { PHONE_ALARMS_SECTION } from "./settingsSections";
import { ToggleField } from "./ToggleField";
import { useConfigurationForm } from "./useConfigurationForm";

const SETUP_STEPS = [
  "Create an application at pushover.net, then paste its API token here.",
  "Each person installs Pushover and copies their user key.",
  "In Pushover's settings, turn on Critical Alerts for emergency and high priority.",
  "Add each person here and send a test.",
  "Changing the token during an outage stops the API from cancelling alarms sent with the old one.",
];

function describeTestResult(recipientCount: number): string {
  return `Sent to ${String(recipientCount)} ${recipientCount === 1 ? "phone" : "phones"}`;
}

export function PhoneAlarmsSection() {
  const { draft, loadError, setDraft, save, isSaving, saveError } = useConfigurationForm();
  const [newToken, setNewToken] = useState("");
  const [didClearToken, setDidClearToken] = useState(false);
  const tokenInputId = useId();
  const sendTest = useMutation(postApiV1PhoneAlarmsTestMutation());

  async function savePhoneAlarms() {
    setDidClearToken(false);
    const didSave = await save(["phoneAlarmsEnabled"], newToken ? { pushoverAppToken: newToken } : {});
    if (didSave) setNewToken("");
  }

  async function clearToken() {
    const didClear = await save([], { clearPushoverAppToken: true });
    setDidClearToken(didClear);
  }

  return (
    <GroupPanel title={PHONE_ALARMS_SECTION.title} anchorId={PHONE_ALARMS_SECTION.anchorId}>
      {loadError ? <ErrorNotice message={loadError} /> : null}
      {!draft && !loadError ? <LoadingNotice /> : null}
      <p className={styles.note}>
        Rings the phones of everyone listed below through Do Not Disturb when the grid drops, using Pushover.
      </p>
      <ol className={styles.steps}>
        {SETUP_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {draft ? (
        <>
          <ToggleField
            label="Phone alarms"
            hint="Off sends nothing, whatever the token and phones below."
            isChecked={draft.phoneAlarmsEnabled}
            onChange={(isChecked) => {
              setDraft({ phoneAlarmsEnabled: isChecked });
            }}
          />
          <p className={styles.note}>
            Pushover app token: currently {draft.pushoverConfigured ? "configured" : "not set"}. It is write-only, so
            once saved it cannot be read back.
          </p>
          <div className={fieldStyles.field}>
            <label htmlFor={tokenInputId} className={fieldStyles.label}>
              Pushover app token
            </label>
            <input
              id={tokenInputId}
              type="password"
              autoComplete="off"
              className={fieldStyles.wideInput}
              value={newToken}
              placeholder="Leave blank to keep the current token"
              onChange={(event) => {
                setNewToken(event.target.value);
              }}
            />
          </div>
          {draft.pushoverConfigured ? (
            <button
              type="button"
              className={styles.clearButton}
              disabled={isSaving}
              onClick={() => void clearToken()}
            >
              Clear token
            </button>
          ) : null}
          {didClearToken ? <SuccessNotice message="Token cleared." /> : null}
          <SaveBar isSaving={isSaving} error={saveError} onSave={() => void savePhoneAlarms()} />
        </>
      ) : null}
      <PhoneRecipients />
      <div className={styles.test}>
        <button
          type="button"
          className={styles.testButton}
          disabled={sendTest.isPending}
          onClick={() => {
            sendTest.mutate({});
          }}
        >
          {sendTest.isPending ? "Sending…" : "Send test"}
        </button>
        {sendTest.isSuccess ? (
          <SuccessNotice message={describeTestResult(sendTest.data.data?.recipientCount ?? 0)} />
        ) : null}
        {sendTest.isError ? <ErrorNotice message={describePhoneAlarmError(sendTest.error, "test")} /> : null}
      </div>
    </GroupPanel>
  );
}
