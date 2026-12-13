# Phone alarm through Do Not Disturb (Pushover): design

Date: 2026-12-13 · Status: approved by owner ("looks good, build it")

## Intent
Phones must ring for the outages that matter, even on silent or Do Not Disturb, so someone sheds load before the battery hits the 10% cutoff. Apple only lets apps with a special entitlement break through Do Not Disturb. Pushover has it, so the API delivers phone alarms through Pushover's API. No native app is needed.

## Decisions (owner)
| Event | Pushover delivery |
|---|---|
| `grid_lost` | **Emergency**: priority 2, retry 60 s, expire 3600 s, tag `outage` |
| `low_battery` | **Emergency**: same as grid lost, tag `outage` |
| `load_added` | **High**: priority 1, once |
| `grid_restored` | **Normal**: priority 0. First cancels every emergency tagged `outage` (`POST /1/receipts/cancel_by_tag/outage.json`) |
| `fault_detected`, `inverter_hot` | **Normal**: priority 0 |
| `long_outage` | Not sent |

- **Everyone in the recipient list gets the same alerts** (my call; the owner didn't ask for per-person choices).

## Shape
- **API, Application:**
  - `PhoneAlarmPolicy.For(eventType)` returns `PhoneAlarm?`: priority, retry/expire, a tag to set, a tag to cancel first, and a sound (`siren` for emergency, `persistent` for high, default otherwise). It's pure and unit-tested.
- **API, Domain and configuration:**
  - `Configuration.PhoneAlarmsEnabled` (default false) and `Configuration.PushoverAppToken` (write-only, like the webhook secret: the DTO exposes `PushoverConfigured`, and the request takes `PushoverAppToken` / `ClearPushoverAppToken`).
  - New entity `PhoneRecipient { Id, Name, UserKey, Enabled }`.
- **API, endpoints:** under `api/v1/phone-alarms`, all `[Authorize]`, enveloped and typed:
  - `GET recipients`, `POST recipients` (validates the key with Pushover `/1/users/validate.json` before saving, and returns 422 `invalid_user_key` if Pushover rejects it), `DELETE recipients/{id}`;
  - `POST test`, which sends a high-priority test message to all recipients and is rate-limited to 3 a minute.
- **API, Infrastructure:**
  - An `IPushoverClient` wraps `https://api.pushover.net/1/` (`messages.json`, `receipts/cancel_by_tag`, `users/validate`).
  - `PhoneAlarmChannel : IAlertChannel`, in the same pattern as `PushChannel`: a scoped DB read of the configuration and enabled recipients. It skips when disabled, when there's no token, or when there are no recipients. It sends one message per alert with comma-separated user keys (Pushover allows up to 50), with `url` set to the app. It's best-effort and logs failures; the publisher already isolates channels.
- **Web:** a "Phone alarms" group in Settings (both themes, `--page-*` tokens):
  - an enable toggle and a write-only app token;
  - a recipients list (name and user key, add and remove, showing the validation error from the API);
  - a "Send test" button;
  - a short setup guide: create a Pushover application, install Pushover, turn on Critical Alerts for emergency and high priority, and paste the user key.

## Non-goals
Per-person event choices, quiet hours, acknowledgement callbacks (a receipt is shown nowhere), and SMS or calls.

## Constraints
- The engineering standard.
- The app token must never be returned by the API.
- Migrations are additive.
- Tests use the repo's existing pattern of unit tests with fakes: there is no DB test harness.
