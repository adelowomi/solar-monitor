import type { AlarmSummary, AlertEvent } from "../../shared/alertEvent";
import { useDeviceSettings } from "../../shared/deviceSettings";
import { ControlRoomView } from "./control/ControlRoomView";
import { SignalView } from "./signal/SignalView";
import styles from "./NowPage.module.css";
import type { HouseData } from "./useHouseData";

interface NowPageProps {
  house: HouseData;
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

export function NowPage({ house, recentEvents, alarmSummary }: NowPageProps) {
  const { settings } = useDeviceSettings();
  const view = settings.defaultView;

  return (
    <div className={styles.page} data-view={view}>
      {view === "signal" ? (
        <SignalView
          state={house.state}
          samples={house.samples}
          loadSteps={house.loadSteps}
          todaySolar={house.todaySolar}
          weekGridUptimePercent={house.weekGridUptimePercent}
          today={house.today}
          usableBatteryKwh={house.forecast?.availableBatteryKwh ?? null}
        />
      ) : (
        <ControlRoomView
          state={house.state}
          samples={house.samples}
          recentEvents={recentEvents}
          alarmSummary={alarmSummary}
        />
      )}
    </div>
  );
}
