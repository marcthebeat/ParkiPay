---
title: iPhone shortcut
---

# iPhone shortcut

Action names vary slightly between iOS versions.

## Why CarPlay

Apple's guide lists a **Disconnects** option for the CarPlay trigger. It describes the Bluetooth trigger as firing on connection only. If the car has no CarPlay, use the **Arrive** trigger at 22 Richmond Hill and skip the distance check. That will also fire when you walk past.

## Before you start

- Settings > Privacy & Security > Location Services > Shortcuts: allow it, with Precise Location on.
- Type addresses and messages as **plain text**. If a blue token with an icon appears in a box, Shortcuts has put in a variable. Delete it and type instead, unless a step below asks for a variable.

## The trigger

Shortcuts > Automation > + > CarPlay. Tick **Disconnects**, untick **Connects**, and choose **Run Immediately**. The title at the top must read "When CarPlay disconnects".

## The location check

Both versions below start with these actions:

1. **Get Current Location**
2. **Get Distance**
   - From: the **Current Location** variable.
   - To: tap the box, clear it, type `22 Richmond Hill, Bournemouth` and pick the match. If it shows a token such as "Street", it is measuring the distance to wherever you already are, so the check passes everywhere.
   - Tap the arrow and set the unit to **kilometres** and, if it is offered, the route to **Direct**. A UK phone may start on miles.
3. **If** Distance **is less than** `0.15`

Everything else goes between **If** and **End If**.

## Version 1: reminder only, before the service is live

4. **Start Timer** for 5 minutes
5. **Show Notification**: type `Pay for parking now`
6. **Open URLs**: type `https://payment.sipcarparks.co.uk/Park.aspx?PBP=810949`

This buys nothing. It nags, and opens the SIP form for you to pay.

## Version 2: once the service is live

Delete the three actions from version 1 and add these instead. Have your `SERVICE_TOKEN` ready to paste.

4. **Get Contents of URL**
   - URL: type `https://api.parkipay.app/arrived`
   - Tap the arrow. Method: `POST`
   - Headers: add `Authorization`, with the value `Bearer YOUR_SERVICE_TOKEN`
5. **Get Dictionary Value**: Value for `message` in the **Contents of URL** variable
6. **Show Notification**: the **Dictionary Value** variable

You should see "Buying parking now." In dry-run mode it says "Dry run: parking will NOT be bought."

## If the call fails

Shortcuts cannot catch an error. When the call fails, iOS stops the shortcut and shows its own failure message, which is easy to miss. Two things cover that:

- The service never heard of the arrival, so it sends "Is the car in the car park?" at the set time.
- If the service itself is down, an outside uptime check tells you. See [Setup](/setup).

## Test it

- [ ] Park with the phone locked and in a pocket. The notification appears.
- [ ] Disconnect CarPlay somewhere else, or press the play button at home. Nothing happens.
- [ ] Trigger it twice. The second message says parking is already paid or already running.
- [ ] If it misses inside the car park, the location fix is probably poor. Raise `0.15` to `0.3`.

## A different car

The trigger and the registration both belong to one car. On a day with another car, pay by hand and tap **I have paid it myself** in the prompt.
