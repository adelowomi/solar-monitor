import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { client } from "../../lib/api/client.gen";
import type { ConfigurationDto, PhoneRecipientDto, PollerStatusDto, PushDeviceDto } from "../../lib/api/types.gen";
import type { AutoArmOutcome, WakeLockStatus } from "../../shared/alertEvent";
import type { NotificationControls } from "../../shared/notificationControls";
import { SettingsPage } from "./SettingsPage";
import navStyles from "./SettingsNav.module.css";
import styles from "./SettingsPage.module.css";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE = 422;
const HTTP_BAD_GATEWAY = 502;
const TEST_RECIPIENT_COUNT = 2;
const CUTOFF_PERCENT = 12;

const CONFIGURATION: ConfigurationDto = {
  gridTariffNgnPerKwh: 225,
  dieselTariffNgnPerKwh: 900,
  installedCapacityKwp: 6.6,
  batteryNominalKwh: 10,
  batteryCutoffSocPercent: 10,
  assumedSunHoursPerDay: 5,
  sundownLocal: "18:30:00",
  sunriseLocal: "06:30:00",
  webhookUrl: null,
  webhookSecretConfigured: false,
  webhookOnGridLost: true,
  webhookOnGridRestored: false,
  webhookOnFault: true,
  phoneAlarmsEnabled: false,
  pushoverConfigured: true,
  pvStringDriftPercentThreshold: 15,
  recipients: ["owner@example.com"],
  emailConfigured: true,
  emailOnGridLost: true,
  emailOnGridRestored: true,
  emailOnFault: true,
  emailOnLowBattery: true,
  lowBatterySocThreshold: 30,
  alertOnHighTemp: true,
  highTempThreshold: 70,
  alertOnLoadAdded: true,
  loadAddedThresholdKw: 1,
  emailOnLongOutage: true,
  longOutageMinutesThreshold: 120,
  emailDailySummaryAtLocal: "07:00:00",
  emailMidDaySummaryAtLocal: null,
  emailWeeklySummaryAtLocal: null,
  emailWeeklySummaryDay: "sunday",
};

const POLLER_STATUS: PollerStatusDto = {
  credentialsConfigured: true,
  account: "owner@siseli.test",
  pollIntervalSeconds: 60,
};

const PUSH_DEVICE: PushDeviceDto = {
  id: 1,
  deviceId: "device-1",
  label: "Kitchen laptop",
  userAgent: null,
  lastSeenAt: "2026-12-13T10:00:00Z",
  enabled: true,
  endpoint: "https://push.example/endpoint-1",
};

const PHONE_RECIPIENT: PhoneRecipientDto = { id: 7, name: "Ada", userKeyMasked: "••••ab12", enabled: true };

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  body: unknown;
}

function envelope(data: unknown): Response {
  return Response.json({ success: true, message: "ok", data, statusCode: HTTP_OK });
}

function phoneAlarmFailure({ status, code }: { status: number; code: string }): Response {
  return Response.json({ success: false, message: "failed", error: { code, message: code } }, { status });
}

function installServer(
  options: {
    patchStatus?: number;
    configuration?: Partial<ConfigurationDto>;
    /** Fields the server rewrites in its PATCH reply, as it does when it normalizes input. */
    patchReply?: Partial<ConfigurationDto>;
    /** Status and error code the server answers a new phone recipient with; omitted means it is created. */
    addPhoneFailure?: { status: number; code: string };
    phoneTestFailure?: { status: number; code: string };
    /** How many phones the test reports reaching; defaults to TEST_RECIPIENT_COUNT. */
    testRecipientCount?: number;
  } = {},
): RecordedRequest[] {
  const configuration = { ...CONFIGURATION, ...options.configuration };
  const recorded: RecordedRequest[] = [];
  client.setConfig({
    baseUrl: "https://api.test",
    fetch: async (resource: RequestInfo | URL) => {
      const input = new Request(resource);
      const url = new URL(input.url);
      const text = await input.clone().text();
      const body: unknown = text ? JSON.parse(text) : undefined;
      recorded.push({ method: input.method, path: url.pathname, search: url.search, body });
      if (url.pathname === "/api/v1/configuration") {
        if (input.method === "PATCH" && options.patchStatus === HTTP_BAD_REQUEST) {
          return Response.json(
            { success: false, message: "bad", error: { code: "invalid", message: "Cutoff is out of range" } },
            { status: HTTP_BAD_REQUEST },
          );
        }
        return envelope(
          input.method === "PATCH" ? { ...configuration, ...(body as object), ...options.patchReply } : configuration,
        );
      }
      if (url.pathname === "/api/v1/phone-alarms/recipients") {
        const failure = options.addPhoneFailure;
        if (input.method === "POST" && failure) return phoneAlarmFailure(failure);
        return envelope(input.method === "POST" ? PHONE_RECIPIENT : [PHONE_RECIPIENT]);
      }
      if (url.pathname.startsWith("/api/v1/phone-alarms/recipients/")) return envelope(null);
      if (url.pathname === "/api/v1/phone-alarms/test") {
        const failure = options.phoneTestFailure;
        return failure ? phoneAlarmFailure(failure) : envelope({ recipientCount: options.testRecipientCount ?? TEST_RECIPIENT_COUNT });
      }
      if (url.pathname === "/api/v1/poller/status") return envelope(POLLER_STATUS);
      if (url.pathname === "/api/events/push/devices") return Response.json([PUSH_DEVICE]);
      return Response.json({}, { status: HTTP_OK });
    },
  });
  return recorded;
}

function notificationControls(overrides: Partial<NotificationControls> = {}): NotificationControls {
  return {
    permission: "default",
    isEnabled: false,
    toggle: vi.fn(),
    requestPermission: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

function renderSettings(
  props: {
    lastAutoArmOutcome?: AutoArmOutcome | null;
    wakeLockStatus?: WakeLockStatus;
    isAlarmArmed?: boolean;
    onTestAlarm?: () => void;
    notifications?: NotificationControls;
  } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <SettingsPage
        onTestAlarm={props.onTestAlarm ?? vi.fn()}
        isAlarmArmed={props.isAlarmArmed ?? true}
        notifications={props.notifications ?? notificationControls()}
        lastAutoArmOutcome={props.lastAutoArmOutcome ?? null}
        wakeLockStatus={props.wakeLockStatus ?? "idle"}
      />
    </QueryClientProvider>,
  );
}

function groupNamed(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

async function patchBodyAfter(recorded: RecordedRequest[], act: () => void): Promise<Record<string, unknown>> {
  act();
  await waitFor(() => {
    expect(recorded.some((request) => request.method === "PATCH")).toBe(true);
  });
  return recorded.find((request) => request.method === "PATCH")?.body as Record<string, unknown>;
}

describe("SettingsPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    client.setConfig({ fetch: undefined });
  });

  it("saves home system fields", async () => {
    const recorded = installServer();
    renderSettings();
    const cutoff = await screen.findByLabelText("Inverter cutoff");
    fireEvent.change(cutoff, { target: { value: String(CUTOFF_PERCENT) } });
    fireEvent.click(within(groupNamed("Home system")).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(recorded.some((request) => request.method === "PATCH")).toBe(true);
    });
    const patch = recorded.find((request) => request.method === "PATCH");
    const body = patch?.body as Record<string, unknown>;
    expect(body.batteryCutoffSocPercent).toBe(CUTOFF_PERCENT);
    expect(Object.keys(body).filter((key) => key.startsWith("email") || key === "recipients")).toEqual([]);
  });

  it("recipients round-trip as a list", async () => {
    const recorded = installServer();
    renderSettings();
    const recipients = await screen.findByLabelText("Recipient emails");
    fireEvent.change(recipients, { target: { value: "a@x.com, b@x.com" } });
    fireEvent.click(within(groupNamed("Email")).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(recorded.some((request) => request.method === "PATCH")).toBe(true);
    });
    const body = recorded.find((request) => request.method === "PATCH")?.body as Record<string, unknown>;
    expect(body.recipients).toEqual(["a@x.com", "b@x.com"]);
  });

  it("keeps a trailing comma while typing recipients", async () => {
    installServer();
    renderSettings();
    const recipients = await screen.findByLabelText<HTMLInputElement>("Recipient emails");
    fireEvent.change(recipients, { target: { value: "a@x.com," } });
    expect(recipients.value).toBe("a@x.com,");
  });

  it("revoking a push device calls delete", async () => {
    const recorded = installServer();
    renderSettings();
    fireEvent.click(await screen.findByRole("button", { name: /Revoke/ }));
    await waitFor(() => {
      expect(recorded.some((request) => request.method === "DELETE")).toBe(true);
    });
    const request = recorded.find((candidate) => candidate.method === "DELETE");
    expect(new URLSearchParams(request?.search).get("endpoint")).toBe(PUSH_DEVICE.endpoint);
  });

  it("guide reports last load", () => {
    installServer();
    renderSettings({ lastAutoArmOutcome: "needed_click" });
    expect(screen.getByText(/needed a click/)).toBeInTheDocument();
  });

  it("guide reports an automatic arm", () => {
    installServer();
    renderSettings({ lastAutoArmOutcome: "armed_without_click" });
    expect(screen.getByText(/armed by itself/)).toBeInTheDocument();
  });

  it("offers to enable browser notifications until permission is granted", () => {
    installServer();
    const notifications = notificationControls({ permission: "default" });
    renderSettings({ notifications });
    fireEvent.click(screen.getByRole("button", { name: "Enable browser notifications" }));
    expect(notifications.requestPermission).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("checkbox", { name: "Browser notifications" })).toBeNull();
  });

  it("explains a blocked notification permission", () => {
    installServer();
    renderSettings({ notifications: notificationControls({ permission: "denied" }) });
    expect(screen.getByText(/blocked in the browser settings/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enable browser notifications" })).toBeNull();
  });

  it("toggles browser notifications once permission is granted", () => {
    installServer();
    const notifications = notificationControls({ permission: "granted", isEnabled: true });
    renderSettings({ notifications });
    const toggle = screen.getByRole("checkbox", { name: "Browser notifications" });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(notifications.toggle).toHaveBeenCalledTimes(1);
  });

  it("disables Test alarm until the alarm is armed", () => {
    installServer();
    const onTestAlarm = vi.fn();
    renderSettings({ isAlarmArmed: false, onTestAlarm });
    const button = screen.getByRole("button", { name: "Test alarm" });
    expect(button).toBeDisabled();
    expect(screen.getByText("Arm the alarm first (top bar)")).toBeInTheDocument();
    fireEvent.click(button);
    expect(onTestAlarm).not.toHaveBeenCalled();
  });

  it("plays the test alarm when armed", () => {
    installServer();
    const onTestAlarm = vi.fn();
    renderSettings({ isAlarmArmed: true, onTestAlarm });
    fireEvent.click(screen.getByRole("button", { name: "Test alarm" }));
    expect(onTestAlarm).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Arm the alarm first (top bar)")).toBeNull();
  });

  it("names a push device by user agent when its label is blank", async () => {
    installServer();
    const originalFetch = client.getConfig().fetch;
    client.setConfig({
      fetch: async (resource: RequestInfo | URL) => {
        const url = new URL(new Request(resource).url);
        if (url.pathname === "/api/events/push/devices") {
          return Response.json([{ ...PUSH_DEVICE, label: "  ", userAgent: "Mozilla/5.0 Test" }]);
        }
        return originalFetch ? originalFetch(resource) : envelope(CONFIGURATION);
      },
    });
    renderSettings();
    expect(await screen.findByRole("button", { name: "Revoke push access for Mozilla/5.0 Test" })).toBeInTheDocument();
  });

  it("save failure is visible", async () => {
    installServer({ patchStatus: HTTP_BAD_REQUEST });
    renderSettings();
    const cutoff = await screen.findByLabelText("Inverter cutoff");
    fireEvent.change(cutoff, { target: { value: "99" } });
    fireEvent.click(within(groupNamed("Home system")).getByRole("button", { name: "Save" }));
    const alert = await within(groupNamed("Home system")).findByRole("alert");
    expect(alert.textContent).toContain("Cutoff is out of range");
  });

  it("clearing the midday summary time sends the explicit clear flag", async () => {
    const recorded = installServer({ configuration: { emailMidDaySummaryAtLocal: "12:30:00" } });
    renderSettings();
    fireEvent.click(await screen.findByRole("button", { name: "Turn off Midday check" }));
    const body = await patchBodyAfter(recorded, () => {
      fireEvent.click(within(groupNamed("Email")).getByRole("button", { name: "Save" }));
    });
    expect(body.emailMidDaySummaryAtLocal).toBeNull();
    expect(body.clearEmailMidDaySummary).toBe(true);
  });

  it("a webhook save with a blank secret leaves the secret out", async () => {
    const recorded = installServer({ configuration: { webhookSecretConfigured: true } });
    renderSettings();
    const urlInput = await screen.findByLabelText("Webhook URL");
    fireEvent.change(urlInput, { target: { value: "https://hooks.example/new" } });
    const body = await patchBodyAfter(recorded, () => {
      fireEvent.click(within(groupNamed("Webhook")).getByRole("button", { name: "Save" }));
    });
    expect(body.webhookUrl).toBe("https://hooks.example/new");
    expect(body).not.toHaveProperty("webhookSecret");
    expect(body).not.toHaveProperty("clearWebhookSecret");
  });

  it("Clear secret sends only the clear flag", async () => {
    const recorded = installServer({ configuration: { webhookSecretConfigured: true } });
    renderSettings();
    const clearButton = await within(groupNamed("Webhook")).findByRole("button", { name: "Clear secret" });
    const body = await patchBodyAfter(recorded, () => {
      fireEvent.click(clearButton);
    });
    expect(body).toEqual({ clearWebhookSecret: true });
  });

  it("the volume slider cannot go below the minimum audible volume", () => {
    installServer();
    renderSettings();
    expect(screen.getByLabelText(/^Volume/)).toHaveAttribute("min", "0.1");
  });

  it("a cleared number field shows an error and blocks that group's Save, not 0", async () => {
    const recorded = installServer();
    renderSettings();
    const homeSystem = groupNamed("Home system");
    const cutoff = await within(homeSystem).findByLabelText<HTMLInputElement>("Inverter cutoff");
    fireEvent.change(cutoff, { target: { value: "" } });

    expect(cutoff.value).toBe("");
    expect(cutoff).toHaveAttribute("aria-invalid", "true");
    expect(within(homeSystem).getByText("Enter a number")).toBeInTheDocument();
    const save = within(homeSystem).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(recorded.some((request) => request.method === "PATCH")).toBe(false);
    // Only the group with the bad field is blocked.
    expect(within(groupNamed("Thresholds")).getByRole("button", { name: "Save" })).toBeEnabled();

    fireEvent.change(cutoff, { target: { value: String(CUTOFF_PERCENT) } });
    expect(within(homeSystem).queryByText("Enter a number")).toBeNull();
    const body = await patchBodyAfter(recorded, () => {
      fireEvent.click(within(homeSystem).getByRole("button", { name: "Save" }));
    });
    expect(body.batteryCutoffSocPercent).toBe(CUTOFF_PERCENT);
  });

  it("shows the saved webhook URL from the server after a save, not the stale edit", async () => {
    const savedUrl = "https://hooks.example/normalized";
    const recorded = installServer({ patchReply: { webhookUrl: savedUrl } });
    renderSettings();
    const webhook = groupNamed("Webhook");
    const urlInput = await within(webhook).findByLabelText<HTMLInputElement>("Webhook URL");
    fireEvent.change(urlInput, { target: { value: "  https://hooks.example/typed  " } });
    await patchBodyAfter(recorded, () => {
      fireEvent.click(within(webhook).getByRole("button", { name: "Save" }));
    });
    await waitFor(() => {
      expect(urlInput.value).toBe(savedUrl);
    });
  });

  it("the notifications button's accessible name is its visible text", () => {
    installServer();
    renderSettings({ notifications: notificationControls({ permission: "default" }) });
    const enable = screen.getByRole("button", { name: "Enable browser notifications" });
    expect(enable).not.toHaveAttribute("aria-label");
    expect(enable).toHaveTextContent("Enable browser notifications");
  });

  describe("phone alarms", () => {
    function phoneAlarms(): HTMLElement {
      return groupNamed("Phone alarms");
    }

    async function addPhone(name: string, userKey: string) {
      const group = phoneAlarms();
      fireEvent.change(await within(group).findByLabelText("Name"), { target: { value: name } });
      fireEvent.change(within(group).getByLabelText("Pushover user key"), { target: { value: userKey } });
      fireEvent.click(within(group).getByRole("button", { name: "Add phone" }));
    }

    it("lists each recipient by name and masked key", async () => {
      installServer();
      renderSettings();
      expect(await within(phoneAlarms()).findByText("Ada")).toBeInTheDocument();
      expect(within(phoneAlarms()).getByText("••••ab12")).toBeInTheDocument();
    });

    it("adding a phone posts the name and key, then reloads the list", async () => {
      const recorded = installServer();
      renderSettings();
      await addPhone("Bola", "uQiRzpo4DXghDmr9QzzfQu27cmVRsG");
      await waitFor(() => {
        expect(recorded.filter((request) => request.method === "POST" && request.path.includes("phone-alarms"))).toHaveLength(1);
      });
      const post = recorded.find((request) => request.method === "POST");
      expect(post?.body).toEqual({ name: "Bola", userKey: "uQiRzpo4DXghDmr9QzzfQu27cmVRsG" });
      await waitFor(() => {
        const listCalls = recorded.filter(
          (request) => request.method === "GET" && request.path === "/api/v1/phone-alarms/recipients",
        );
        expect(listCalls.length).toBeGreaterThan(1);
      });
    });

    it("shows a readable alert when Pushover rejects the user key", async () => {
      installServer({ addPhoneFailure: { status: HTTP_UNPROCESSABLE, code: "invalid_user_key" } });
      renderSettings();
      await addPhone("Bola", "nope");
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent(/user key/i);
    });

    it("shows a readable alert for a duplicate recipient", async () => {
      installServer({ addPhoneFailure: { status: HTTP_CONFLICT, code: "duplicate_recipient" } });
      renderSettings();
      await addPhone("Bola", "dup");
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent(/already/i);
    });

    it("asks for a token first when adding a phone before one is saved", async () => {
      installServer({ addPhoneFailure: { status: HTTP_UNPROCESSABLE, code: "phone_alarms_not_configured" } });
      renderSettings();
      await addPhone("Bola", "key");
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent("Save a Pushover app token first.");
    });

    it("asks to paste the token again when Pushover rejects it", async () => {
      installServer({ addPhoneFailure: { status: HTTP_UNPROCESSABLE, code: "invalid_app_token" } });
      renderSettings();
      await addPhone("Bola", "key");
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent(
        "Pushover rejected the app token. Paste it again.",
      );
    });

    it("explains when Pushover cannot be reached", async () => {
      installServer({ addPhoneFailure: { status: HTTP_BAD_GATEWAY, code: "pushover_unreachable" } });
      renderSettings();
      await addPhone("Bola", "key");
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent("Could not reach Pushover");
    });

    it("removing a phone calls delete with its id", async () => {
      const recorded = installServer();
      renderSettings();
      fireEvent.click(await within(phoneAlarms()).findByRole("button", { name: "Remove Ada" }));
      await waitFor(() => {
        expect(recorded.some((request) => request.method === "DELETE")).toBe(true);
      });
      expect(recorded.find((request) => request.method === "DELETE")?.path).toBe(
        "/api/v1/phone-alarms/recipients/7",
      );
    });

    it("the test button reports how many phones it reached", async () => {
      installServer();
      renderSettings();
      fireEvent.click(await within(phoneAlarms()).findByRole("button", { name: "Send test" }));
      expect(await within(phoneAlarms()).findByText("Sent to 2 phones")).toBeInTheDocument();
    });

    it("the test button uses the singular for one phone", async () => {
      installServer({ testRecipientCount: 1 });
      renderSettings();
      fireEvent.click(await within(phoneAlarms()).findByRole("button", { name: "Send test" }));
      expect(await within(phoneAlarms()).findByText("Sent to 1 phone")).toBeInTheDocument();
    });

    it("the test button explains a missing setup", async () => {
      installServer({ phoneTestFailure: { status: HTTP_UNPROCESSABLE, code: "phone_alarms_not_configured" } });
      renderSettings();
      fireEvent.click(await within(phoneAlarms()).findByRole("button", { name: "Send test" }));
      expect(await within(phoneAlarms()).findByRole("alert")).toHaveTextContent(
        "Save a Pushover app token and add at least one phone before sending a test.",
      );
    });

    it("a save with a blank token leaves the token out", async () => {
      const recorded = installServer();
      renderSettings();
      const toggle = await within(phoneAlarms()).findByRole("checkbox", { name: "Phone alarms" });
      fireEvent.click(toggle);
      const body = await patchBodyAfter(recorded, () => {
        fireEvent.click(within(phoneAlarms()).getByRole("button", { name: "Save" }));
      });
      expect(body).toEqual({ phoneAlarmsEnabled: true });
    });

    it("a typed token is sent on save", async () => {
      const recorded = installServer();
      renderSettings();
      fireEvent.change(await within(phoneAlarms()).findByLabelText("Pushover app token"), {
        target: { value: "azGDORePK8gMaC0QOYAMyEEuzJnyUi" },
      });
      const body = await patchBodyAfter(recorded, () => {
        fireEvent.click(within(phoneAlarms()).getByRole("button", { name: "Save" }));
      });
      expect(body.pushoverAppToken).toBe("azGDORePK8gMaC0QOYAMyEEuzJnyUi");
    });

    it("Clear token sends only the clear flag", async () => {
      const recorded = installServer();
      renderSettings();
      const clearButton = await within(phoneAlarms()).findByRole("button", { name: "Clear token" });
      const body = await patchBodyAfter(recorded, () => {
        fireEvent.click(clearButton);
      });
      expect(body).toEqual({ clearPushoverAppToken: true });
    });

    it("shows the setup steps", () => {
      installServer();
      renderSettings();
      expect(within(phoneAlarms()).getByText(/Critical Alerts/)).toBeInTheDocument();
      expect(
        within(phoneAlarms()).getByText(
          "Changing the token during an outage stops the API from cancelling alarms sent with the old one.",
        ),
      ).toBeInTheDocument();
    });
  });

  describe("section navigation and layout", () => {
    const SECTIONS = [
      { name: "This device", id: "this-device" },
      { name: "Home system", id: "home-system" },
      { name: "Alerts", id: "alerts" },
      { name: "Email", id: "email" },
      { name: "Webhook", id: "webhook" },
      { name: "Phone alarms", id: "phone-alarms" },
      { name: "Poller", id: "poller" },
    ];

    it.each(SECTIONS)("links $name to #$id and the section carries that id", async ({ name, id }) => {
      installServer();
      renderSettings();
      await screen.findByLabelText("Inverter cutoff");
      const nav = screen.getByRole("navigation", { name: "Settings sections" });
      expect(within(nav).getByRole("link", { name })).toHaveAttribute("href", `#${id}`);
      expect(groupNamed(name)).toHaveAttribute("id", id);
    });

    it("lists the sections in order", () => {
      installServer();
      renderSettings();
      const nav = screen.getByRole("navigation", { name: "Settings sections" });
      expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual(
        SECTIONS.map((section) => section.name),
      );
    });

    it("puts the groups in the container the laptop media rule targets, and the nav in its own", () => {
      installServer();
      renderSettings();
      const nav = screen.getByRole("navigation", { name: "Settings sections" });
      expect(styles.groups).toBeTruthy();
      expect(navStyles.nav).toBeTruthy();
      expect(styles.layout).toBeTruthy();
      expect(nav).toHaveClass(navStyles.nav ?? "missing");
      const groups = groupNamed("This device").parentElement;
      expect(groups).toHaveClass(styles.groups ?? "missing");
      expect(groups?.parentElement).toHaveClass(styles.layout ?? "missing");
    });
  });
});
