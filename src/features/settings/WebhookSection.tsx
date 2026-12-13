import { useId, useState } from "react";
import fieldStyles from "./fields.module.css";
import { GroupPanel } from "./GroupPanel";
import { WEBHOOK_SECTION } from "./settingsSections";
import { ErrorNotice, LoadingNotice, SuccessNotice } from "../../shared/ui/Notice";
import { SaveBar } from "./SaveBar";
import { ToggleField } from "./ToggleField";
import { useConfigurationForm } from "./useConfigurationForm";
import styles from "./WebhookSection.module.css";

export function WebhookSection() {
  const { draft, loadError, setDraft, save, isSaving, saveError } = useConfigurationForm();
  const [newSecret, setNewSecret] = useState("");
  const [didClearSecret, setDidClearSecret] = useState(false);
  const urlInputId = useId();
  const secretInputId = useId();

  async function saveWebhook() {
    if (!draft) return;
    setDidClearSecret(false);
    // The server treats a null URL as "unchanged", so an emptied field is sent as an empty string.
    // The URL is also named in the fields, so a successful save drops the edit and shows the saved URL.
    const extra = { webhookUrl: draft.webhookUrl ?? "", ...(newSecret ? { webhookSecret: newSecret } : {}) };
    const didSave = await save(["webhookUrl", "webhookOnGridLost", "webhookOnGridRestored", "webhookOnFault"], extra);
    if (didSave) setNewSecret("");
  }

  async function clearSecret() {
    const didClear = await save([], { clearWebhookSecret: true });
    setDidClearSecret(didClear);
  }

  return (
    <GroupPanel title={WEBHOOK_SECTION.title} anchorId={WEBHOOK_SECTION.anchorId} headingTag="h3">
      {loadError ? <ErrorNotice message={loadError} /> : null}
      {!draft && !loadError ? <LoadingNotice /> : null}
      {draft ? (
        <>
          <p className={styles.note}>
            On grid transitions and faults, the API POSTs a small JSON payload to this URL with an{" "}
            <code>X-Sunhouse-Event</code> header and, if a secret is set, an HMAC-SHA256{" "}
            <code>X-Sunhouse-Signature</code> header.
          </p>
          <div className={fieldStyles.field}>
            <label htmlFor={urlInputId} className={fieldStyles.label}>
              Webhook URL
            </label>
            <input
              id={urlInputId}
              type="url"
              className={fieldStyles.wideInput}
              value={draft.webhookUrl ?? ""}
              placeholder="https://hooks.slack.com/..."
              onChange={(event) => {
                setDraft({ webhookUrl: event.target.value });
              }}
            />
          </div>
          <ToggleField
            label="Send on grid lost"
            isChecked={draft.webhookOnGridLost}
            onChange={(isChecked) => {
              setDraft({ webhookOnGridLost: isChecked });
            }}
          />
          <ToggleField
            label="Send on grid restored"
            isChecked={draft.webhookOnGridRestored}
            onChange={(isChecked) => {
              setDraft({ webhookOnGridRestored: isChecked });
            }}
          />
          <ToggleField
            label="Send on fault detected"
            isChecked={draft.webhookOnFault}
            onChange={(isChecked) => {
              setDraft({ webhookOnFault: isChecked });
            }}
          />
          <p className={styles.note}>
            Signing secret: currently {draft.webhookSecretConfigured ? "configured" : "not set"}. It is write-only,
            so once saved it cannot be read back.
          </p>
          <div className={fieldStyles.field}>
            <label htmlFor={secretInputId} className={fieldStyles.label}>
              New webhook secret
            </label>
            <input
              id={secretInputId}
              type="password"
              autoComplete="off"
              className={fieldStyles.wideInput}
              value={newSecret}
              placeholder="Leave blank to keep the current secret"
              onChange={(event) => {
                setNewSecret(event.target.value);
              }}
            />
          </div>
          {draft.webhookSecretConfigured ? (
            <button
              type="button"
              className={styles.clearButton}
              disabled={isSaving}
              onClick={() => void clearSecret()}
            >
              Clear secret
            </button>
          ) : null}
          {didClearSecret ? <SuccessNotice message="Secret cleared." /> : null}
          <SaveBar isSaving={isSaving} error={saveError} onSave={() => void saveWebhook()} />
        </>
      ) : null}
    </GroupPanel>
  );
}
