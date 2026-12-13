import type { AlarmSummary, AlertEvent } from "../../shared/alertEvent";
import { useDeviceSettings, type NowView } from "../../shared/deviceSettings";
import { ControlRoomView } from "./control/ControlRoomView";
import styles from "./NowPage.module.css";
import { SignalView } from "./signal/SignalView";
import { useHouseData } from "./useHouseData";
import { ViewSwitch } from "./ViewSwitch";

interface NowPageProps {
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

export function NowPage({ recentEvents, alarmSummary }: NowPageProps) {
  const { settings, updateSettings } = useDeviceSettings();
  const house = useHouseData();
  const view = settings.defaultView;

  function handleViewChange(next: NowView) {
    updateSettings({ defaultView: next });
  }

  return (
    <div className={styles.page}>
      {/* The top bar is hidden on phones, so the switch lives with the page. */}
      <div className={styles.switchRow}>
        <ViewSwitch view={view} onChange={handleViewChange} />
      </div>
      <div data-view={view}>
        {view === "signal" ? (
          <SignalView
            state={house.state}
            samples={house.samples}
            loadSteps={house.loadSteps}
            todaySolar={house.todaySolar}
            weekGridUptimePercent={house.weekGridUptimePercent}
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
    </div>
  );
}
