import { GroupPanel } from "./GroupPanel";
import { ErrorNotice, LoadingNotice } from "../../shared/ui/Notice";
import { NumberField } from "./NumberField";
import { SaveBar } from "./SaveBar";
import { useInvalidFields } from "./useInvalidFields";
import { ToggleField } from "./ToggleField";
import { useConfigurationForm, type ConfigurationField } from "./useConfigurationForm";

const ALERT_FIELDS: ConfigurationField[] = [
  "alertOnLoadAdded",
  "loadAddedThresholdKw",
  "lowBatterySocThreshold",
  "alertOnHighTemp",
  "highTempThreshold",
  "longOutageMinutesThreshold",
];

export function AlertsSection() {
  const { draft, loadError, setDraft, save, isSaving, saveError } = useConfigurationForm();
  const { hasInvalidFields, validityHandler } = useInvalidFields();

  return (
    <GroupPanel title="Thresholds" headingTag="h3">
      {loadError ? <ErrorNotice message={loadError} /> : null}
      {!draft && !loadError ? <LoadingNotice /> : null}
      {draft ? (
        <>
          <ToggleField
            label="Alert when load is added on battery"
            hint="Alert when load jumps by the threshold while the grid is out"
            isChecked={draft.alertOnLoadAdded}
            onChange={(isChecked) => {
              setDraft({ alertOnLoadAdded: isChecked });
            }}
          />
          <NumberField
            label="Load-added threshold"
            unit="kW"
            value={draft.loadAddedThresholdKw}
            onValidityChange={validityHandler("loadAddedThresholdKw")}
            onChange={(loadAddedThresholdKw) => {
              setDraft({ loadAddedThresholdKw });
            }}
          />
          <NumberField
            label="Low-battery threshold"
            hint="Alert once per outage when the battery crosses below"
            unit="%"
            value={draft.lowBatterySocThreshold}
            onValidityChange={validityHandler("lowBatterySocThreshold")}
            onChange={(lowBatterySocThreshold) => {
              setDraft({ lowBatterySocThreshold });
            }}
          />
          <ToggleField
            label="Alert on high inverter temperature"
            isChecked={draft.alertOnHighTemp}
            onChange={(isChecked) => {
              setDraft({ alertOnHighTemp: isChecked });
            }}
          />
          <NumberField
            label="High-temperature threshold"
            unit="°C"
            value={draft.highTempThreshold}
            onValidityChange={validityHandler("highTempThreshold")}
            onChange={(highTempThreshold) => {
              setDraft({ highTempThreshold });
            }}
          />
          <NumberField
            label="Long-outage threshold"
            hint="Alert once per outage that lasts longer than this"
            unit="min"
            value={draft.longOutageMinutesThreshold}
            onValidityChange={validityHandler("longOutageMinutesThreshold")}
            onChange={(longOutageMinutesThreshold) => {
              setDraft({ longOutageMinutesThreshold });
            }}
          />
          <SaveBar
            isSaving={isSaving}
            isDisabled={hasInvalidFields}
            error={saveError}
            onSave={() => void save(ALERT_FIELDS)}
          />
        </>
      ) : null}
    </GroupPanel>
  );
}
