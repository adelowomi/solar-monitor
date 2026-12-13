import { useEffect, useRef } from "react";
import { BellRing, X } from "lucide-react";
import type { AlertEvent } from "../../shared/alertEvent";
import styles from "./AlarmBanner.module.css";

const RED_FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<circle cx="16" cy="16" r="15" fill="#dc2626"/>' +
      '<rect x="14" y="7" width="4" height="12" rx="2" fill="#fff"/>' +
      '<circle cx="16" cy="24" r="2.5" fill="#fff"/>' +
    "</svg>"
  );

interface AlarmBannerProps {
  event: AlertEvent | null;
  onDismiss: () => void;
}

export function AlarmBanner({ event, onDismiss }: AlarmBannerProps) {
  const originalTitle = useRef(document.title);
  const originalIcon = useRef<string | null>(null);

  // Title flash + favicon swap: the only signals that survive a muted machine.
  useEffect(() => {
    if (!event) return;

    const existing = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const didCreateLink = !existing;
    const link =
      existing ??
      (() => {
        const element = document.createElement("link");
        element.rel = "icon";
        document.head.appendChild(element);
        return element;
      })();

    originalTitle.current = document.title;
    // null when the page had no favicon link at all — distinct from "" which
    // would mean an empty-but-present href.
    originalIcon.current = link.getAttribute("href");
    link.setAttribute("href", RED_FAVICON);

    let isOn = false;
    const flash = window.setInterval(() => {
      isOn = !isOn;
      document.title = isOn ? `⚠ ${event.title} — Sunhouse` : originalTitle.current;
    }, 1000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.clearInterval(flash);
      window.removeEventListener("keydown", onKey);
      document.title = originalTitle.current;
      if (didCreateLink) {
        // We made this <link> ourselves — remove it rather than leaving a
        // half-restored element with the red icon still showing.
        link.remove();
      } else if (originalIcon.current !== null) {
        link.setAttribute("href", originalIcon.current);
      } else {
        link.removeAttribute("href");
      }
    };
  }, [event, onDismiss]);

  if (!event) return null;

  const isCritical = event.severity === "critical";

  return (
    <div
      role="alert"
      onClick={onDismiss}
      className={styles.banner}
      data-severity={isCritical ? "critical" : "warning"}
    >
      <BellRing className={styles.icon} />
      <div className={styles.text}>
        <p className={styles.title}>{event.title}</p>
        <p className={styles.body}>{event.body}</p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        autoFocus
        className={styles.silence}
      >
        <X className={styles.silenceIcon} />
        Silence
      </button>
    </div>
  );
}
