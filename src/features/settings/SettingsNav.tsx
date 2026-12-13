import styles from "./SettingsNav.module.css";
import { SETTINGS_SECTIONS } from "./settingsSections";

export function SettingsNav() {
  return (
    <nav aria-label="Settings sections" className={styles.nav}>
      {SETTINGS_SECTIONS.map((section) => (
        <a key={section.anchorId} href={`#${section.anchorId}`} className={styles.link}>
          {section.title}
        </a>
      ))}
    </nav>
  );
}
