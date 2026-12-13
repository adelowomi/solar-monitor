export interface SettingsSection {
  title: string;
  /** Anchor id on the section's panel; the nav links to it. */
  anchorId: string;
}

export const DEVICE_SECTION: SettingsSection = { title: "This device", anchorId: "this-device" };
export const HOME_SYSTEM_SECTION: SettingsSection = { title: "Home system", anchorId: "home-system" };
export const ALERTS_SECTION: SettingsSection = { title: "Alerts", anchorId: "alerts" };
export const EMAIL_SECTION: SettingsSection = { title: "Email", anchorId: "email" };
export const WEBHOOK_SECTION: SettingsSection = { title: "Webhook", anchorId: "webhook" };
export const PHONE_ALARMS_SECTION: SettingsSection = { title: "Phone alarms", anchorId: "phone-alarms" };
export const POLLER_SECTION: SettingsSection = { title: "Poller", anchorId: "poller" };

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  DEVICE_SECTION,
  HOME_SYSTEM_SECTION,
  ALERTS_SECTION,
  EMAIL_SECTION,
  WEBHOOK_SECTION,
  PHONE_ALARMS_SECTION,
  POLLER_SECTION,
];
