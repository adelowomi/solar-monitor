import type { AlarmSummary, AlertEvent } from "../../shared/alertEvent";
import { useDeviceSettings } from "../../shared/deviceSettings";
import { ControlRoomView } from "./control/ControlRoomView";
import { SignalView } from "./signal/SignalView";
import { useHouseData } from "./useHouseData";

interface NowPageProps {
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

export function NowPage({ recentEvents, alarmSummary }: NowPageProps) {
  const { settings } = useDeviceSettings();
  const house = useHouseData();
  const view = settings.defaultView;

  return (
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
  );
}
