# Phone Alarm (Pushover) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Grid-lost and low-battery alarms ring every recipient's phone through Do Not Disturb until acknowledged, with load-added and the lesser events as described in the spec.

**Architecture:** A new `PhoneAlarmChannel` in the API's existing alert pipeline. A pure `PhoneAlarmPolicy` maps events to Pushover deliveries. Recipients and the app token are managed through new endpoints and the web Settings page.

**Tech Stack:** .NET 10 / EF Core MySQL (`~/Documents/sunhouse-api`); React 19 / CSS modules / hey-api (`~/Documents/sunhouse/sunhouse`).

**Spec:** `docs/superpowers/specs/2026-12-13-phone-alarm-design.md` (web repo).

## Global Constraints
- Engineering standard (`core.md`, `api.md`, `dotnet.md`, `web.md`).
- Exact Pushover values from the spec table:
  - emergency: priority 2, retry 60, expire 3600, tag `outage`, sound `siren`;
  - high: priority 1, sound `persistent`;
  - normal: priority 0;
  - `grid_restored` cancels tag `outage` first.
- `long_outage` is never sent.
- The app token is write-only and never serialised in a response or log.
- Error codes are `invalid_user_key` (422) and `phone_alarms_not_configured` (422 on test without a token or recipients).
- Web: `--page-*` tokens only, features don't import each other, and every call goes through the generated client.

## Review Focus
1. A grid-lost emergency must be cancelled when the grid returns, even if nobody acknowledged it. Test in Task 2.
2. Disabled alarms, a missing token or no recipients means nothing is sent and nothing throws. Test in Task 2.
3. A Pushover HTTP failure (4xx/5xx/timeout) is logged with context and doesn't break other channels. Test in Task 2.
4. The app token never appears in `GET /configuration` or in logs. Test in Task 1.
5. An invalid user key is rejected with `invalid_user_key` and not saved. Test in Task 1.

---

### Task 1: API data, configuration and endpoints
**Files:** the `Configuration` entity, DTO and service (`PhoneAlarmsEnabled`, `PushoverAppToken` write-only); a new `PhoneRecipient` entity and EF configuration; a migration `PhoneAlarms`; an `IPushoverClient` interface (Application) with a `PushoverClient` implementation (Infrastructure, typed `HttpClient`, base `https://api.pushover.net/1/`); a `PhoneAlarmService` (Application) with recipients list, add with validation, remove and test; a `PhoneAlarmsController`; DI registration; tests.

**Interfaces:**
- `IPushoverClient`:
  - `Task<PushoverSendResult> SendAsync(PushoverMessage message, CancellationToken ct = default)`;
  - `Task<bool> ValidateUserAsync(string appToken, string userKey, CancellationToken ct = default)`;
  - `Task CancelByTagAsync(string appToken, string tag, CancellationToken ct = default)`.
- `PushoverMessage(string AppToken, IReadOnlyList<string> UserKeys, string Title, string Body, int Priority, int? RetrySeconds, int? ExpireSeconds, string? Tag, string? Sound, string? Url)`.
- DTOs: `PhoneRecipientDto(int Id, string Name, string UserKeyMasked, bool Enabled)` (the masked key shows the last 4 characters only), `AddPhoneRecipientRequest(string Name, string UserKey)`, `PhoneAlarmTestDto(int RecipientCount)`.
- `ConfigurationDto` adds `PhoneAlarmsEnabled` and `PushoverConfigured`. `UpdateConfigurationRequest` adds `PhoneAlarmsEnabled`, `PushoverAppToken` and `ClearPushoverAppToken`.
- [ ] Tests (fake `IPushoverClient`):
  - `Configuration_dto_never_contains_the_app_token` (serialise and assert the token string is absent);
  - `Adding_a_recipient_with_a_key_pushover_rejects_returns_invalid_user_key_and_saves_nothing`;
  - `Recipient_dto_masks_all_but_last_four`;
  - `Test_without_token_or_recipients_returns_phone_alarms_not_configured`.

  Service logic must be testable without a DB: keep the logic in pure helpers, or follow the existing service test style.
- [ ] Export the OpenAPI document to `<workspace>/task-1-swagger.json`. Commit `feat(phone): Pushover recipients, configuration and endpoints`. Don't merge or push.

### Task 2: Policy and channel
**Files:** `Sunhouse.Application/Alerts/PhoneAlarmPolicy.cs` (+ `PhoneAlarm.cs`), `Sunhouse.Infrastructure/Alerts/PhoneAlarmChannel.cs`, DI registration in `Program.cs`, tests `PhoneAlarmPolicyTests.cs` and `PhoneAlarmChannelTests.cs`.

**Interfaces:** `PhoneAlarmPolicy.For(string eventType) : PhoneAlarm?`, where `PhoneAlarm(int Priority, int? RetrySeconds, int? ExpireSeconds, string? Tag, string? CancelTagFirst, string? Sound)`.
- [ ] Policy tests: one per event type in the spec table, with exact values, plus `long_outage` returns null.
- [ ] Channel tests, with a fake `IPushoverClient` and an in-memory way to supply configuration and recipients. If the channel reads the DB like `PushChannel`, put that read behind a small `IPhoneAlarmSettingsReader` so the channel is testable without a DB.
  - `Grid_restored_cancels_the_outage_tag_before_sending`;
  - `Grid_lost_sends_one_emergency_to_all_enabled_recipients` (asserts priority 2, retry 60, expire 3600, tag `outage`, sound `siren`, and the user keys list);
  - `Sends_nothing_when_disabled_or_untokened_or_without_recipients`;
  - `Logs_and_swallows_a_pushover_failure`;
  - `Long_outage_is_never_sent`.
- [ ] Commit `feat(phone): ring phones through Do Not Disturb for outages`. Don't merge or push.

### Task 3: Web Settings "Phone alarms"
**Files:** `src/features/settings/PhoneAlarmsSection.tsx` (+ css) and `PhoneRecipients.tsx` (+ css); add it to `SettingsPage.tsx`, the nav (`settingsSections.ts`, id `#phone-alarms`) and the tests. Refresh `openapi/sunhouse-v1.json` from the Task 1 export and run `npm run gen-api`.
- The group holds:
  - an enable toggle and a write-only app token, mirroring the webhook secret pattern: "Leave blank to keep the current token" and a Clear button;
  - the recipients list (name, masked key, remove) and an add form (name and user key, with the API's `invalid_user_key` shown as `role="alert"`);
  - "Send test" (disabled while pending; shows "Sent to N phones" or the error);
  - the setup guide with these steps:
    1. Create an application at pushover.net, then paste its API token here.
    2. Each person installs Pushover and copies their user key.
    3. In Pushover's settings, turn on Critical Alerts for emergency and high priority.
    4. Add each person here and send a test.
- [ ] Tests:
  - adding a recipient posts the name and key;
  - an `invalid_user_key` response shows the alert;
  - removing calls delete with the id;
  - the test button shows "Sent to 2 phones";
  - the token field omits the token when blank and Clear sends only `clearPushoverAppToken: true`.
- [ ] Commit `feat(settings): phone alarms through Pushover`.

### Task 4: Integration (controller)
Migrate (SQL script), deploy the API, refresh the snapshot, run the web checks, merge and deploy the web app. Then hand the owner the setup steps.
