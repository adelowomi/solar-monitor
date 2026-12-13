import type { NowView } from "../../shared/deviceSettings";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";

const VIEW_OPTIONS: { value: NowView; label: string }[] = [
  { value: "signal", label: "Signal" },
  { value: "control", label: "Control room" },
];

interface ViewSwitchProps {
  view: NowView;
  onChange: (view: NowView) => void;
}

export function ViewSwitch({ view, onChange }: ViewSwitchProps) {
  return <SegmentedControl label="View" options={VIEW_OPTIONS} value={view} onChange={onChange} />;
}
