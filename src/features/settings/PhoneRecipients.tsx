import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Smartphone, Trash2 } from "lucide-react";
import { useId, useState, type SyntheticEvent } from "react";
import {
  deleteApiV1PhoneAlarmsRecipientsByIdMutation,
  getApiV1PhoneAlarmsRecipientsOptions,
  postApiV1PhoneAlarmsRecipientsMutation,
} from "../../lib/api/@tanstack/react-query.gen";
import { describeLoadError } from "../../shared/api/describeLoadError";
import { selectData } from "../../shared/api/envelope";
import { ErrorNotice, LoadingNotice } from "../../shared/ui/Notice";
import fieldStyles from "./fields.module.css";
import { describePhoneAlarmError } from "./phoneAlarmErrors";
import styles from "./PhoneRecipients.module.css";

export function PhoneRecipients() {
  const queryClient = useQueryClient();
  const recipientsOptions = getApiV1PhoneAlarmsRecipientsOptions();
  const recipientsQuery = useQuery({ ...recipientsOptions, select: selectData });
  const refreshRecipients = () => queryClient.invalidateQueries({ queryKey: recipientsOptions.queryKey });
  const addRecipient = useMutation({ ...postApiV1PhoneAlarmsRecipientsMutation(), onSuccess: refreshRecipients });
  const removeRecipient = useMutation({
    ...deleteApiV1PhoneAlarmsRecipientsByIdMutation(),
    onSuccess: refreshRecipients,
  });
  const [name, setName] = useState("");
  const [userKey, setUserKey] = useState("");
  const nameInputId = useId();
  const keyInputId = useId();

  function handleAdd(event: SyntheticEvent) {
    event.preventDefault();
    addRecipient.mutate(
      { body: { name: name.trim(), userKey: userKey.trim() } },
      {
        onSuccess: () => {
          setName("");
          setUserKey("");
        },
      },
    );
  }

  const recipients = recipientsQuery.data;
  const canAdd = name.trim() !== "" && userKey.trim() !== "" && !addRecipient.isPending;

  return (
    <div className={styles.recipients}>
      <h3 className={styles.title}>Phones</h3>
      {recipientsQuery.isError ? <ErrorNotice message={describeLoadError(recipientsQuery.error)} /> : null}
      {recipientsQuery.isPending ? <LoadingNotice /> : null}
      {recipients?.length === 0 ? <p className={styles.note}>No phones added yet.</p> : null}
      {recipients && recipients.length > 0 ? (
        <ul className={styles.list}>
          {recipients.map((recipient) => (
            <li key={recipient.id} className={styles.row}>
              <Smartphone size={16} aria-hidden="true" className={styles.icon} />
              <span className={styles.name}>{recipient.name}</span>
              <span className={styles.key}>{recipient.userKeyMasked}</span>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${recipient.name}`}
                disabled={removeRecipient.isPending}
                onClick={() => {
                  removeRecipient.mutate({ path: { id: recipient.id } });
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {removeRecipient.isError ? <ErrorNotice message={describePhoneAlarmError(removeRecipient.error, "removePhone")} /> : null}
      <form className={styles.form} onSubmit={handleAdd}>
        <div className={styles.inputs}>
          <div className={fieldStyles.field}>
            <label htmlFor={nameInputId} className={fieldStyles.label}>
              Name
            </label>
            <input
              id={nameInputId}
              type="text"
              autoComplete="off"
              className={fieldStyles.wideInput}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </div>
          <div className={fieldStyles.field}>
            <label htmlFor={keyInputId} className={fieldStyles.label}>
              Pushover user key
            </label>
            <input
              id={keyInputId}
              type="text"
              autoComplete="off"
              spellCheck={false}
              className={fieldStyles.wideInput}
              value={userKey}
              onChange={(event) => {
                setUserKey(event.target.value);
              }}
            />
          </div>
        </div>
        <button type="submit" className={styles.add} disabled={!canAdd}>
          {addRecipient.isPending ? "Adding…" : "Add phone"}
        </button>
        {addRecipient.isError ? <ErrorNotice message={describePhoneAlarmError(addRecipient.error, "addPhone")} /> : null}
      </form>
    </div>
  );
}
