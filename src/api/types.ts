// Local-only FE types (everything API-shaped lives in ./sunhouse.ts).

import type { AlarmEventSetting, AlertEventType } from "../shared/alertEvent";

export { ALERT_EVENT_TYPES } from "../shared/alertEvent";
export type { AlarmEventSetting, AlarmTone, AlertEventType } from "../shared/alertEvent";

export interface UserSettings {
  batteryCapacityKwh: number;
  /** The inverter shuts off at this SOC, so charge below it never powers the house. */
  batteryCutoffSocPercent: number;
  alertGridRestored: boolean;
  alertGridLost: boolean;
  alertLowBattery: boolean;
  alertHighTemp: boolean;
  alertFault: boolean;
  alarmArmIntent: boolean;
  alarmDurationSeconds: number;
  alarmVolume: number;
  alarmEvents: Record<AlertEventType, AlarmEventSetting>;
}

export const DEFAULT_SETTINGS: UserSettings = {
  batteryCapacityKwh: 32,
  batteryCutoffSocPercent: 10,
  alertGridRestored: true,
  alertGridLost: true,
  alertLowBattery: true,
  alertHighTemp: true,
  alertFault: true,
  alarmArmIntent: false,
  alarmDurationSeconds: 20,
  alarmVolume: 0.8,
  alarmEvents: {
    grid_lost: { sound: true, tone: "siren" },
    grid_restored: { sound: false, tone: "chime" },
    low_battery: { sound: false, tone: "pulse" },
    inverter_hot: { sound: false, tone: "pulse" },
    fault_detected: { sound: false, tone: "alert" },
    long_outage: { sound: false, tone: "pulse" },
    load_added: { sound: true, tone: "alert" },
  },
};

export type SummaryTone = "good" | "warm" | "bad" | "neutral";

export interface DerivedSummary {
  tone: SummaryTone;
  message: string;
}
