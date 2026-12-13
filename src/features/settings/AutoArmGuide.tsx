import type { AutoArmOutcome } from "../../shared/alertEvent";
import styles from "./AutoArmGuide.module.css";

const SITE_NAME = "solar.adelowomi.com";

interface AutoArmGuideProps {
  lastAutoArmOutcome: AutoArmOutcome | null;
}

function describeOutcome(outcome: AutoArmOutcome | null): string {
  if (outcome === "armed_without_click") return "On the last load, the alarm armed by itself.";
  if (outcome === "needed_click") return "On the last load, the alarm needed a click.";
  return "No page load has tried to arm the alarm on this device yet.";
}

// Firefox only: other browsers either lack the call or report a policy that is not the sound setting.
function readFirefoxAutoplayPolicy(): string | null {
  if (!navigator.userAgent.includes("Firefox")) return null;
  if (!("getAutoplayPolicy" in navigator) || typeof navigator.getAutoplayPolicy !== "function") return null;
  const policy: unknown = Reflect.apply(navigator.getAutoplayPolicy, navigator, ["audiocontext"]);
  return typeof policy === "string" ? policy : null;
}

export function AutoArmGuide({ lastAutoArmOutcome }: AutoArmGuideProps) {
  const firefoxPolicy = readFirefoxAutoplayPolicy();
  return (
    <div className={styles.guide}>
      <h3 className={styles.title}>Make the alarm automatic</h3>
      <p className={styles.outcome}>{describeOutcome(lastAutoArmOutcome)}</p>
      <p className={styles.note}>
        Allow sound for {SITE_NAME} so the alarm arms without a click, then reload this page to check.
      </p>
      <dl className={styles.browsers}>
        <dt>Chrome</dt>
        <dd>
          Click the site icon left of the address bar, open Site settings and set Sound to Allow.
        </dd>
        <dt>Safari</dt>
        <dd>
          Choose Safari, then Settings for This Website, and set Auto-Play to Allow All Auto-Play.
        </dd>
        <dt>Firefox</dt>
        <dd>
          Open Settings, then Privacy &amp; Security, find Autoplay under Permissions and allow audio for{" "}
          {SITE_NAME}.
          {firefoxPolicy ? <span className={styles.policy}> This browser reports: {firefoxPolicy}.</span> : null}
        </dd>
      </dl>
    </div>
  );
}
