import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import { Send } from "lucide-react";
import { postApiV1EmailTestMutation } from "../../lib/api/@tanstack/react-query.gen";
import type { DayOfWeek } from "../../lib/api/types.gen";
import { describeLoadError } from "../../shared/api/describeLoadError";
import styles from "./EmailSection.module.css";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { EMAIL_SECTION } from "./settingsSections";
import { ErrorNotice, LoadingNotice, SuccessNotice } from "../../shared/ui/Notice";
import { RecipientsField } from "./RecipientsField";
import { SaveBar } from "./SaveBar";
import { TimeField } from "./TimeField";
import { ToggleField } from "./ToggleField";
import { useConfigurationForm, type ConfigurationField } from "./useConfigurationForm";

const EMAIL_FIELDS: ConfigurationField[] = [
  "recipients",
  "emailOnGridLost",
  "emailOnGridRestored",
  "emailOnFault",
  "emailOnLowBattery",
  "emailOnLongOutage",
  "emailDailySummaryAtLocal",
  "emailMidDaySummaryAtLocal",
  "emailWeeklySummaryAtLocal",
  "emailWeeklySummaryDay",
];

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
  { value: "saturday", label: "Saturday" },
];

function isDayOfWeek(value: string): value is DayOfWeek {
  return DAYS.some((day) => day.value === value);
}

export function EmailSection() {
  const dayInputId = useId();
  const { draft, loadError, setDraft, save, isSaving, saveError } = useConfigurationForm();
  const testEmail = useMutation(postApiV1EmailTestMutation());

  return (
    <GroupPanel title={EMAIL_SECTION.title} anchorId={EMAIL_SECTION.anchorId} headingTag="h3">
      {loadError ? <ErrorNotice message={loadError} /> : null}
      {!draft && !loadError ? <LoadingNotice /> : null}
      {draft ? (
        <>
          <p className={styles.note}>
            Every inbox here receives each alert and summary email. Separate addresses with commas.
          </p>
          <RecipientsField
            recipients={draft.recipients}
            onChange={(recipients) => {
              setDraft({ recipients });
            }}
          />
          <div className={styles.testRow}>
            <button
              type="button"
              className={styles.testButton}
              disabled={testEmail.isPending || draft.recipients.length === 0}
              onClick={() => {
                testEmail.mutate({ body: { to: null } });
              }}
            >
              <Send size={14} aria-hidden="true" />
              {testEmail.isPending ? "Sending…" : "Send test email"}
            </button>
            {draft.emailConfigured ? <span className={styles.badge}>API can send</span> : null}
          </div>
          {testEmail.isError ? <ErrorNotice message={describeLoadError(testEmail.error)} /> : null}
          {testEmail.data?.data ? (
            testEmail.data.data.sent ? (
              <SuccessNotice message={`Sent test email to ${testEmail.data.data.recipients.join(", ")}`} />
            ) : (
              <ErrorNotice message="Test email was not sent" />
            )
          ) : null}

          <ToggleField
            label="Email when grid is lost"
            hint="One email per outage when mains drops"
            isChecked={draft.emailOnGridLost}
            onChange={(isChecked) => {
              setDraft({ emailOnGridLost: isChecked });
            }}
          />
          <ToggleField
            label="Email when grid is restored"
            hint="With outage duration"
            isChecked={draft.emailOnGridRestored}
            onChange={(isChecked) => {
              setDraft({ emailOnGridRestored: isChecked });
            }}
          />
          <ToggleField
            label="Email on inverter fault"
            hint="First-seen alert per fault transition"
            isChecked={draft.emailOnFault}
            onChange={(isChecked) => {
              setDraft({ emailOnFault: isChecked });
            }}
          />
          <ToggleField
            label="Email on low battery"
            isChecked={draft.emailOnLowBattery}
            onChange={(isChecked) => {
              setDraft({ emailOnLowBattery: isChecked });
            }}
          />
          <ToggleField
            label="Email on long outage"
            isChecked={draft.emailOnLongOutage}
            onChange={(isChecked) => {
              setDraft({ emailOnLongOutage: isChecked });
            }}
          />

          <p className={styles.note}>Scheduled summaries. Clear a time to disable that summary. All times are local.</p>
          <TimeField
            label="Morning recap"
            hint="Yesterday's totals"
            isOptional
            value={draft.emailDailySummaryAtLocal ?? null}
            onChange={(emailDailySummaryAtLocal) => {
              setDraft({ emailDailySummaryAtLocal });
            }}
          />
          <TimeField
            label="Midday check"
            hint="Today's progress so far"
            isOptional
            value={draft.emailMidDaySummaryAtLocal ?? null}
            onChange={(emailMidDaySummaryAtLocal) => {
              setDraft({ emailMidDaySummaryAtLocal });
            }}
          />
          <TimeField
            label="Weekly recap"
            hint="Sent on the day chosen below"
            isOptional
            value={draft.emailWeeklySummaryAtLocal ?? null}
            onChange={(emailWeeklySummaryAtLocal) => {
              setDraft({ emailWeeklySummaryAtLocal });
            }}
          />
          <div className={fieldStyles.field}>
            <label htmlFor={dayInputId} className={fieldStyles.label}>
              Weekly recap day
            </label>
            <select
              id={dayInputId}
              className={fieldStyles.select}
              value={draft.emailWeeklySummaryDay}
              onChange={(event) => {
                if (isDayOfWeek(event.target.value)) setDraft({ emailWeeklySummaryDay: event.target.value });
              }}
            >
              {DAYS.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </select>
          </div>

          <SaveBar isSaving={isSaving} error={saveError} onSave={() => void save(EMAIL_FIELDS)} />
        </>
      ) : null}
    </GroupPanel>
  );
}
