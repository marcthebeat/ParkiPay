---
title: Decisions
---

# Decisions

| Decision | Why |
| --- | --- |
| Build the full tool now | Marc, 29 December 2026: skip the two week phone-only trial in the original specification |
| Separate from every other project | Own repository, hosting, secrets and domain |
| Docs on Vercel, service on Fly.io | The service holds a browser open for minutes, keeps a database on disk and checks itself every 15 seconds. That suits one always-on container, not short-lived functions |
| One machine only | Two would each keep their own record and could both pay |
| Real browser, not plain web requests | Card pages need JavaScript and may show a bank approval step |
| Record "submitted" before submitting | If the process dies at the worst moment, the record errs towards "may have been charged" and never towards paying twice |
| Retry is allowed only before submission | Nothing can have been charged yet |
| CarPlay, not Bluetooth | Apple documents a Disconnects option for CarPlay only |
| Extra status, `not_parked` | The original specification had no way to close a day when the trigger was wrong or the car was elsewhere |
| Alerts return 15 minutes after being acknowledged | Acknowledging is not paying |
| SQLite, using Node's built-in support | One user, one row a day, no extra service or dependency |
| Pushover | It can repeat until acknowledged and break through silent mode |
| Dry run is the default | A missing setting must never spend money |

The original [technical specification](https://claude.ai/artifact/5dwA9jLkmBdZTAS1aBxWC3) has the background. Where it differs from these pages, these pages describe what was built.

## Accepted risks

- SIP's terms may forbid automated purchases. No terms on this were found on the pages read, and SIP has not been asked.
- SIP can change its site at any time, which breaks the payment script.
