---
title: iPhone shortcut
---

# iPhone shortcut

Action names vary slightly between iOS versions.

## Why CarPlay

Apple's guide lists a **Disconnects** option for the CarPlay trigger. It describes the Bluetooth trigger as firing on connection only. If the car has no CarPlay, use the **Arrive** trigger at 22 Richmond Hill and skip the distance check. That will also fire when you walk past.

## Before you start

- Settings > Privacy & Security > Location Services > Shortcuts: allow it, with Precise Location on.
- Have your `SERVICE_TOKEN` ready to paste.

## Build it

Shortcuts > Automation > + > CarPlay > **Disconnects** > **Run Immediately**. Add, in this order:

1. **Get Current Location**
2. **Get Distance** from Current Location to `22 Richmond Hill, Bournemouth`, direct, in km
3. **If** Distance **is less than** `0.15`
4. **Get Contents of URL**
   - URL: `https://api.parkipay.app/arrived`
   - Method: `POST`
   - Headers: `Authorization` set to `Bearer YOUR_SERVICE_TOKEN`
5. **Get Dictionary Value** for `message`
6. **Show Notification**: Dictionary Value
7. **End If**

You should see "Buying parking now." In dry-run mode it says "Dry run: parking will NOT be bought."

## If the call fails

Shortcuts cannot catch an error. When the call fails, iOS stops the shortcut and shows its own failure message, which is easy to miss. Two things cover that:

- The service never heard of the arrival, so it sends "Is the car in the car park?" at the set time.
- If the service itself is down, an outside uptime check tells you. See [Setup](/setup).

## Test it

- [ ] Park with the phone locked and in a pocket. The notification appears.
- [ ] Disconnect CarPlay somewhere else. Nothing happens.
- [ ] Trigger it twice. The second message says parking is already paid or already running.
- [ ] If it misses inside the car park, the location fix is probably poor. Raise `0.15` to `0.3`.

## A different car

The trigger and the registration both belong to one car. On a day with another car, pay by hand and tap **I have paid it myself** in the prompt.
