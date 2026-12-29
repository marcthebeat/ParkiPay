---
title: Data and statuses
---

# Data and statuses

Everything lives on one volume mounted at `/data`: a SQLite file, `parkipay.db`, and a `screenshots` folder.

## Statuses

| Status | Meaning |
| --- | --- |
| `none` | Nothing heard today |
| `arrived` | The shortcut called |
| `paying` | The browser is working through the SIP site |
| `awaiting_approval` | Card details are in; waiting for the bank or the confirmation |
| `paid` | Confirmation read and checked |
| `paid_manually` | You said you paid |
| `failed` | Something went wrong; the loud alert is on |
| `not_parked` | You said the car is not there |

`paid` and `paid_manually` are final for the day.

## The `days` table

One row per day.

| Column | Meaning |
| --- | --- |
| `day` | London date |
| `status` | As above |
| `arrived_at` | First arrival |
| `submitted_at` | Written just *before* card details are sent. While set, no automatic purchase can start that day |
| `paid_at`, `expires_at` | Session times |
| `reference`, `price_pence` | From the SIP site |
| `error` | Why it failed |
| `screenshot` | File name of the last page reached |
| `alert_receipt`, `alert_sent_at` | The loud alert, so it can be checked and cancelled |
| `no_arrival_alerted_at`, `expiry_alerted_at` | Stop each prompt being sent twice |

Times are milliseconds since 1970, UTC.

## The `log` table

One line per event, shown on the day page. Card and token values are removed before anything is written.

Nothing is deleted automatically. References and screenshots are your evidence if a charge has to be appealed.
