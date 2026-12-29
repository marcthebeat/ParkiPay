---
title: Alerts
---

# Alerts

| Alert | When | Behaviour |
| --- | --- | --- |
| Parking paid | The confirmation page has been read and checked | One quiet message: reference, price, end time |
| Approve the parking payment | Card details have just been submitted | One message that breaks through quiet hours |
| **PARKING NOT PAID** | At once on any failure, or 10 minutes after arrival with no confirmation | Siren every minute until acknowledged |
| Is the car in the car park? | Set time on a working day with no arrival | One prompt |
| Parking is about to expire | 20 minutes before the session ends | One reminder |

## When "PARKING NOT PAID" goes off

1. Tap the link in the alert.
2. If the page says **the card may have been charged**, check your bank first.
3. Otherwise pay, using **Open the SIP payment page** or **Buy it for me now**.
4. If you paid yourself, tap **I have paid it myself**. That stops the alerts for the day.

Acknowledging in Pushover only pauses the alert. It returns after 15 minutes if the day is still unsettled. Pushover stops an unanswered alert after 3 hours, so the service then sends a new one.

## Phone settings that matter

In the Pushover app, allow Critical Alerts so the siren sounds in silent mode and Focus. Without it, the loud alert can be missed.
