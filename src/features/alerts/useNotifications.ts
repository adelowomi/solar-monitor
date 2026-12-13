import { useState, useCallback } from "react";

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "denied"
  );
  const [isEnabled, setIsEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  const requestPermission = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setPermission(perm);
    if (perm === "granted") {
      setIsEnabled(true);
      new Notification("Sunhouse notifications enabled", {
        body: "We'll let you know when something important happens.",
      });
    }
  }, []);

  const toggle = useCallback(() => {
    setIsEnabled((isCurrentlyEnabled) => !isCurrentlyEnabled);
  }, []);

  const notify = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (!isEnabled || permission !== "granted") return;
      try {
        new Notification(title, options);
      } catch (error) {
        console.warn("Notification blocked or not supported", error);
      }
    },
    [isEnabled, permission]
  );

  return { permission, isEnabled, toggle, requestPermission, notify };
}
