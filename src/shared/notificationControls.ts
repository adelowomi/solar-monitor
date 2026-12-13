/** What Settings needs from the app's single notifications state; `useAlarm` owns it. */
export interface NotificationControls {
  permission: NotificationPermission;
  isEnabled: boolean;
  toggle: () => void;
  requestPermission: () => Promise<void>;
}
