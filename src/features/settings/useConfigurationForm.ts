import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  getApiV1ConfigurationOptions,
  patchApiV1ConfigurationMutation,
} from "../../lib/api/@tanstack/react-query.gen";
import type { ConfigurationDto, UpdateConfigurationRequest } from "../../lib/api/types.gen";
import { describeLoadError } from "../../shared/api/describeLoadError";
import { selectData } from "../../shared/api/envelope";

/** The fields a group can name: those the server returns and accepts back. */
export type ConfigurationField = Extract<keyof UpdateConfigurationRequest, keyof ConfigurationDto>;

// A cleared scheduled summary must be disabled with an explicit flag, not just a null time.
const CLEAR_FLAG_BY_SUMMARY: Partial<Record<ConfigurationField, keyof UpdateConfigurationRequest>> = {
  emailDailySummaryAtLocal: "clearEmailDailySummary",
  emailMidDaySummaryAtLocal: "clearEmailMidDaySummary",
  emailWeeklySummaryAtLocal: "clearEmailWeeklySummary",
};

export interface ConfigurationForm {
  draft: ConfigurationDto | null;
  loadError: string | null;
  setDraft: (patch: Partial<ConfigurationDto>) => void;
  /**
   * Sends only the named fields (plus any `extra` write-only ones) and keeps the server's reply.
   * Resolves to whether the server accepted it, so a caller can clear what it sent.
   */
  save: (fields: ConfigurationField[], extra?: UpdateConfigurationRequest) => Promise<boolean>;
  isSaving: boolean;
  saveError: string | null;
}

/**
 * Each Settings group calls this once, so every group has its own edits, pending
 * state and error while all of them read the one cached configuration.
 */
export function useConfigurationForm(): ConfigurationForm {
  const queryClient = useQueryClient();
  const configurationOptions = getApiV1ConfigurationOptions();
  const query = useQuery({ ...configurationOptions, select: selectData });
  const mutation = useMutation(patchApiV1ConfigurationMutation());
  const [edits, setEdits] = useState<Partial<ConfigurationDto>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const draft = query.data ? { ...query.data, ...edits } : null;

  function setDraft(patch: Partial<ConfigurationDto>) {
    setEdits((current) => ({ ...current, ...patch }));
  }

  async function save(fields: ConfigurationField[], extra: UpdateConfigurationRequest = {}): Promise<boolean> {
    if (!draft) return false;
    const body: UpdateConfigurationRequest = {};
    for (const field of fields) {
      const value = draft[field] ?? null;
      Object.assign(body, { [field]: value });
      const clearFlag = CLEAR_FLAG_BY_SUMMARY[field];
      if (clearFlag) Object.assign(body, { [clearFlag]: value === null });
    }
    Object.assign(body, extra);
    setSaveError(null);
    try {
      const reply = await mutation.mutateAsync({ body });
      queryClient.setQueryData(configurationOptions.queryKey, reply);
      setEdits((current) => {
        const remaining = { ...current };
        for (const field of fields) Reflect.deleteProperty(remaining, field);
        return remaining;
      });
      return true;
    } catch (error) {
      setSaveError(describeLoadError(error));
      return false;
    }
  }

  return {
    draft,
    loadError: query.isError ? describeLoadError(query.error) : null,
    setDraft,
    save,
    isSaving: mutation.isPending,
    saveError,
  };
}
