---
title: Overview
---

# ParkiPay

ParkiPay buys a day's parking at The Square, Richmond Hill, Bournemouth when the car arrives. It then nags until the payment is confirmed. SIP Car Parks has run the site since 1 December 2026, and a missed payment costs £100.

It serves one driver, one car and one car park. It is meant to be easy to throw away when SIP sells a permit.

## The parts

| Part | Job | Where it runs |
| --- | --- | --- |
| iPhone shortcut | Notices the car has parked and tells the service | Your phone |
| Service | Buys the session, keeps the record, runs the watchdog | One small container on Fly.io, London |
| Pushover | Delivers quiet and loud alerts | Pushover's app |
| Docs | This site | Vercel, behind a password |

## Three rules it never breaks

1. **A day is paid only when SIP's confirmation page has been read and checked.** Anything else counts as unpaid.
2. **Card details are submitted at most once a day.** After that, any doubt goes to you, not to a retry.
3. **It starts in dry-run mode.** It spends money only when `MODE` is `live`.

## Where to start

- Setting it up: [Setup](/setup), then the [iPhone shortcut](/iphone-shortcut).
- An alert has gone off: [Alerts](/alerts).
- Something is broken: [Running it](/operations).
