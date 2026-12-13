import { useQuery } from "@tanstack/react-query";
import { getApiEventsPushDevicesOptions } from "../lib/api/@tanstack/react-query.gen";
import { ALERT_EVENT_TYPES, type AlarmSummary, type AlertEventType } from "../shared/alertEvent";
import type { DeviceSettings } from "../shared/deviceSettings";
import type { AlarmController } from "../features/alerts/useAlarm";

interface AlarmSummaryInput {
  controller: Pick<AlarmController, "status" | "isStreamConnected">;
  settings: Pick<DeviceSettings, "alarmEvents">;
}

/** What the Control room's alarm panel shows, composed here so `now` never imports `alerts`. */
export function useAlarmSummary({ controller, settings }: AlarmSummaryInput): AlarmSummary {
  const pushDevices = useQuery(getApiEventsPushDevicesOptions());
  const soundingEvents: AlertEventType[] = ALERT_EVENT_TYPES.filter(
    (type) => settings.alarmEvents[type].sound,
  );
  return {
    status: controller.status,
    isStreamConnected: controller.isStreamConnected,
    soundingEvents,
    pushDeviceCount: pushDevices.isSuccess ? pushDevices.data.length : null,
  };
}
