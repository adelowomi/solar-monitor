import { useOutletContext } from "react-router";
import { NowPage } from "../features/now/NowPage";
import type { HouseData } from "../features/now/useHouseData";
import type { AlarmSummary, AlertEvent } from "../shared/alertEvent";

export interface NowRouteContext {
  house: HouseData;
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

export function NowRoute() {
  const { house, recentEvents, alarmSummary } = useOutletContext<NowRouteContext>();
  return <NowPage house={house} recentEvents={recentEvents} alarmSummary={alarmSummary} />;
}
