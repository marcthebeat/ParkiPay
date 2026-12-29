---
title: How it works
---

# How it works

```text
Car parks, CarPlay disconnects
        |
iPhone shortcut: within 150 m of the car park?
        |  POST /arrived
Service: already paid or attempted today? -- yes --> stop
        |  no
Buy one 10 hour session on the SIP site
        |
Bank approval, if the bank asks
        |
Read and check the confirmation page
        |
   +----+---------------------+
 checked                 anything else
   |                          |
Quiet "Parking paid"    Loud "PARKING NOT PAID", until settled
```

## A normal morning

1. You switch the engine off. CarPlay disconnects and the shortcut runs.
2. The shortcut checks the location, then calls the service.
3. The service records the arrival and opens the SIP site in a browser of its own.
4. You get "Approve the parking payment". If the bank asks, approve it. Banks can skip this step for small payments, so there may be nothing to approve.
5. The service checks the confirmation page, stores the reference and a screenshot, and sends one quiet message.
6. Twenty minutes before the session ends, you get one reminder.

## The watchdog

Every 15 seconds the service makes three independent checks:

- **Unpaid:** today has failed, or 10 minutes have passed since arrival with no confirmation.
- **No arrival:** it is a working day, past the set time, and nothing has been heard.
- **Expiring:** a session ends within 20 minutes.

If Pushover does not accept an alert, nothing is marked as sent and the next check tries again.

## Repeat triggers

The shortcut may fire twice, for example if CarPlay drops out. The second call is ignored when today is paid, a purchase is running, or card details have already been submitted. If the first attempt failed *before* submitting, a new call does try again, because nothing can have been charged.

## Time

Days, working days and set times all use London time, including summer time. A session bought late in the day can end after midnight, and its reminder still arrives.
