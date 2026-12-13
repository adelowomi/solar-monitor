// Alert vocabulary shared by every feature that reads alarm state. The alerts
// feature owns the behaviour; the types live here so `now` and `settings` never
// import `alerts`.

export const ALERT_EVENT_TYPES = [
  "grid_lost",
  "grid_restored",
  "low_battery",
  "inverter_hot",
  "fault_detected",
  "long_outage",
  "load_added",
] as const;

export type AlertEventType = (typeof ALERT_EVENT_TYPES)[number];

export type AlarmTone = "siren" | "chime" | "pulse" | "alert";

export interface AlarmEventSetting {
  sound: boolean;
  tone: AlarmTone;
}

export interface AlertEventSample {
  gridOn: boolean;
  batterySoc: number;
  generationPowerKw: number;
  totalActivePowerKw: number;
  faultId: number;
  acInputVoltage: number;
  maxHeatSinkTempC: number;
}

export interface AlertEvent {
  id: string;
  type: AlertEventType;
  occurredAt: string;
  severity: "critical" | "warning" | "info";
  title: string;
  body: string;
  replay: boolean;
  sample: AlertEventSample;
}

/** The slice of device settings that decides whether and how an event sounds. */
export interface AlarmPlaybackSettings {
  alarmEvents: Record<AlertEventType, AlarmEventSetting>;
  alarmDurationSeconds: number;
  alarmVolume: number;
}

export type AlarmStatus = "armed" | "armed_reconnecting" | "needs_gesture" | "never_armed";

export type AutoArmOutcome = "armed_without_click" | "needed_click";

export type WakeLockStatus = "held" | "unsupported" | "refused" | "idle";

export interface AlarmSummary {
  status: AlarmStatus;
  isStreamConnected: boolean;
  soundingEvents: AlertEventType[];
  pushDeviceCount: number | null;
}
