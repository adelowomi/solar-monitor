import { GroupPanel } from "./GroupPanel";
import { HOME_SYSTEM_SECTION } from "./settingsSections";
import { ErrorNotice, LoadingNotice } from "../../shared/ui/Notice";
import { NumberField } from "./NumberField";
import { SaveBar } from "./SaveBar";
import { useInvalidFields } from "./useInvalidFields";
import { TimeField } from "./TimeField";
import { useConfigurationForm, type ConfigurationField } from "./useConfigurationForm";

const HOME_SYSTEM_FIELDS: ConfigurationField[] = [
  "batteryNominalKwh",
  "batteryCutoffSocPercent",
  "sundownLocal",
  "sunriseLocal",
  "installedCapacityKwp",
  "assumedSunHoursPerDay",
  "gridTariffNgnPerKwh",
  "dieselTariffNgnPerKwh",
  "pvStringDriftPercentThreshold",
];

export function HomeSystemSection() {
  const { draft, loadError, setDraft, save, isSaving, saveError } = useConfigurationForm();
  const { hasInvalidFields, validityHandler } = useInvalidFields();

  return (
    <GroupPanel title={HOME_SYSTEM_SECTION.title} anchorId={HOME_SYSTEM_SECTION.anchorId}>
      {loadError ? <ErrorNotice message={loadError} /> : null}
      {!draft && !loadError ? <LoadingNotice /> : null}
      {draft ? (
        <>
          <NumberField
            label="Battery nominal capacity"
            unit="kWh"
            value={draft.batteryNominalKwh}
            onValidityChange={validityHandler("batteryNominalKwh")}
            onChange={(batteryNominalKwh) => {
              setDraft({ batteryNominalKwh });
            }}
          />
          <NumberField
            label="Inverter cutoff"
            hint="Battery % at which the inverter shuts off; forecasts stop here"
            unit="%"
            value={draft.batteryCutoffSocPercent}
            onValidityChange={validityHandler("batteryCutoffSocPercent")}
            onChange={(batteryCutoffSocPercent) => {
              setDraft({ batteryCutoffSocPercent });
            }}
          />
          <TimeField
            label="Sundown (local)"
            value={draft.sundownLocal}
            onChange={(sundownLocal) => {
              if (sundownLocal) setDraft({ sundownLocal });
            }}
          />
          <TimeField
            label="Sunrise (local)"
            value={draft.sunriseLocal}
            onChange={(sunriseLocal) => {
              if (sunriseLocal) setDraft({ sunriseLocal });
            }}
          />
          <NumberField
            label="Installed capacity"
            hint="Sum of all PV panel ratings"
            unit="kWp"
            value={draft.installedCapacityKwp}
            onValidityChange={validityHandler("installedCapacityKwp")}
            onChange={(installedCapacityKwp) => {
              setDraft({ installedCapacityKwp });
            }}
          />
          <NumberField
            label="Assumed sun hours"
            hint="Daily peak-sun-hours for your latitude"
            unit="h"
            value={draft.assumedSunHoursPerDay}
            onValidityChange={validityHandler("assumedSunHoursPerDay")}
            onChange={(assumedSunHoursPerDay) => {
              setDraft({ assumedSunHoursPerDay });
            }}
          />
          <NumberField
            label="Grid tariff"
            hint="NGN per kWh, what you would pay the grid"
            unit="₦/kWh"
            value={draft.gridTariffNgnPerKwh}
            onValidityChange={validityHandler("gridTariffNgnPerKwh")}
            onChange={(gridTariffNgnPerKwh) => {
              setDraft({ gridTariffNgnPerKwh });
            }}
          />
          <NumberField
            label="Diesel-equivalent tariff"
            hint="NGN per kWh, the generator alternative"
            unit="₦/kWh"
            value={draft.dieselTariffNgnPerKwh}
            onValidityChange={validityHandler("dieselTariffNgnPerKwh")}
            onChange={(dieselTariffNgnPerKwh) => {
              setDraft({ dieselTariffNgnPerKwh });
            }}
          />
          <NumberField
            label="PV string drift threshold"
            hint="Flag a day if the PV1/PV2 ratio deviates by more"
            unit="%"
            value={draft.pvStringDriftPercentThreshold}
            onValidityChange={validityHandler("pvStringDriftPercentThreshold")}
            onChange={(pvStringDriftPercentThreshold) => {
              setDraft({ pvStringDriftPercentThreshold });
            }}
          />
          <SaveBar
            isSaving={isSaving}
            isDisabled={hasInvalidFields}
            error={saveError}
            onSave={() => void save(HOME_SYSTEM_FIELDS)}
          />
        </>
      ) : null}
    </GroupPanel>
  );
}
