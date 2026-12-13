import { useOutletContext } from "react-router";
import { NowPage } from "../features/now/NowPage";
import type { AlarmSummary, AlertEvent } from "../shared/alertEvent";

export interface NowRouteContext {
  recentEvents: AlertEvent[];
  alarmSummary: AlarmSummary;
}

export function NowRoute() {
  const { recentEvents, alarmSummary } = useOutletContext<NowRouteContext>();
  return <NowPage recentEvents={recentEvents} alarmSummary={alarmSummary} />;
}
