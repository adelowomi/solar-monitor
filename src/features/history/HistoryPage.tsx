import { useSearchParams } from "react-router";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";
import styles from "./HistoryPage.module.css";
import { BatteryHealthSection } from "./sections/BatteryHealthSection";
import { ConsumptionSection } from "./sections/ConsumptionSection";
import { ForecastSection } from "./sections/ForecastSection";
import { OutagesSection } from "./sections/OutagesSection";
import { PerformanceSection } from "./sections/PerformanceSection";
import { RecordsSection } from "./sections/RecordsSection";
import { SavingsSection } from "./sections/SavingsSection";
import { SolarHistorySection } from "./sections/SolarHistorySection";
import { StringsSection } from "./sections/StringsSection";

const SECTIONS = [
  { value: "consumption", label: "Consumption" },
  { value: "history", label: "Solar history" },
  { value: "savings", label: "Savings" },
  { value: "outages", label: "Outages" },
  { value: "battery", label: "Battery health" },
  { value: "forecast", label: "Overnight forecast" },
  { value: "performance", label: "Performance" },
  { value: "strings", label: "PV strings" },
  { value: "records", label: "Records" },
] as const;

type SectionKey = (typeof SECTIONS)[number]["value"];

const DEFAULT_SECTION: SectionKey = "consumption";
const SECTION_PARAM = "section";

function parseSection(value: string | null): SectionKey {
  return SECTIONS.find((section) => section.value === value)?.value ?? DEFAULT_SECTION;
}

function SectionBody({ section }: { section: SectionKey }) {
  switch (section) {
    case "consumption":
      return <ConsumptionSection />;
    case "history":
      return <SolarHistorySection />;
    case "savings":
      return <SavingsSection />;
    case "outages":
      return <OutagesSection />;
    case "battery":
      return <BatteryHealthSection />;
    case "forecast":
      return <ForecastSection />;
    case "performance":
      return <PerformanceSection />;
    case "strings":
      return <StringsSection />;
    case "records":
      return <RecordsSection />;
  }
}

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const section = parseSection(searchParams.get(SECTION_PARAM));

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>History</h1>
        <p className={styles.subtitle}>From your Sunhouse history</p>
      </header>
      <div className={styles.sections}>
        <SegmentedControl
          label="Section"
          options={[...SECTIONS]}
          value={section}
          onChange={(next) => {
            setSearchParams({ [SECTION_PARAM]: next }, { replace: true });
          }}
        />
      </div>
      <SectionBody section={section} />
    </div>
  );
}
