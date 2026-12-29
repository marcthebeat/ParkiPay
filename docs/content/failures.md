---
title: Failure modes
---

# Failure modes

| Failure | Caught by |
| --- | --- |
| Shortcut does not fire | "Is the car in the car park?" |
| A different car that day | The same prompt, then pay by hand |
| No signal in the car park | iOS's own failure message, then the same prompt |
| Service is down | iOS's own failure message, and the outside uptime check |
| Service restarts mid-purchase | The day is marked failed at start-up; loud alert at once |
| SIP site changed, slow or down | Loud alert at once |
| Site blocks automated browsers | Loud alert at once; the tool then works as a reminder only |
| Bank approval ignored | Loud alert after 5 minutes |
| Card declined | Loud alert |
| Price over the ceiling, or tariff missing | Stops before paying; loud alert at once |
| Confirmation does not match the car or car park | Loud alert, with a warning to check the bank |
| Trigger fires twice | One submission a day |
| Pushover refuses an alert | Tried again every 15 seconds |
| Stay runs past the session | Expiry reminder |
| Paid, but a charge arrives anyway | Stored reference and screenshot |

## Not covered

- **Two failures on one morning**, such as a broken payment script and a Pushover outage. This is accepted.
- **Pushover accepts an alert but the phone never shows it**, for example with Critical Alerts off.
- **Service down with no uptime check set up.** Only iOS's own message would tell you.
