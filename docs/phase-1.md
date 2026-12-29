# Phone-only reminders

Three shortcuts to use until the ParkiPay service is live. They remind you. They do not pay.

| Shortcut | Runs | Does |
| --- | --- | --- |
| Parked | When CarPlay disconnects near the car park | Timer, notification, opens the SIP page |
| Paid | When you tap it | Records that today is paid |
| Did you park? | At a set time on working days | Nags unless today is recorded as paid |

Names can differ slightly between iOS versions. These steps have not been run on a real iPhone, so do the tests at the end.

## Variables and typed text

- **Typed text** is shown like `this`. Type it in.
- **Variables** are shown like [this]. Do not type them. Tap the box, then pick the variable from the bar above the keyboard. It appears as a coloured token.

## 1. Parked

Follow "Version 1" in the [iPhone shortcut guide](content/iphone-shortcut.md). It does not need to write to the log.

## 2. Paid

Shortcuts > Shortcuts tab > **+**. Name it `Paid`.

1. **Format Date**
   - Tap the faint word **Date** and pick [Current Date]. Left faint, it is empty and there is no date to record.
   - Tap the arrow. Date Format: **Custom**. Format String: `yyyy-MM-dd`, with capital `MM`.
2. **Append to Text File**
   - Text: type `paid`, one space, then pick [Formatted Date]. It should read: paid [Formatted Date].
   - Folder: **Shortcuts**
   - File Path: `parking-log.txt`
   - Make New Line: on
3. **Show Notification**: `Parking recorded as paid`

Then add it to the Home Screen from its share or details menu.

Tap it only once SIP's confirmation page is showing, then stop the timer by hand.

## 3. Did you park?

Shortcuts > Automation > **+** > **Time of Day**. Choose a time by which you have normally parked and paid, **Weekly**, your working days, and **Run Immediately**. Create a new blank automation and add:

1. **Format Date**: set up exactly as in step 1 of "Paid"
2. **Get File from Folder**
   - Folder: **Shortcuts**
   - File Path: `parking-log.txt`
   - Tap the arrow and turn **Error If Not Found** off
3. **Get Text from Input**: the input is [File]
4. **If** [Text] **contains**: type `paid`, one space, then pick [Formatted Date]
5. **Stop This Shortcut**, inside the If. Delete **Otherwise** if it was added.
6. **End If**
7. **Start Timer** for 1 minute
8. **Show Notification**: `Parking is not recorded as paid today. If the car is at The Square, pay now.`
9. **Open URLs**: `https://payment.sipcarparks.co.uk/Park.aspx?PBP=810949`

Steps 7 to 9 come **after** End If, not inside it. If the log is missing or empty, it should nag, which is the safe way round.

On a day you did not park, stop the timer and ignore it. Do not tap "Paid".

## Test them, in this order

Do this on a day when "Paid" has not been tapped yet.

- [ ] Run "Did you park?". It nags.
- [ ] Tap "Paid". Then in the Files app, open Shortcuts > `parking-log.txt`. The last line is `paid` and today's date, such as `paid 2026-12-30`.
- [ ] Run "Did you park?" again. Nothing happens.
- [ ] Delete that test line if you have not really paid today. Otherwise there will be no nag.
- [ ] Set the automation a few minutes ahead and lock the phone. It still nags. If iOS asks you to unlock first, choose a time when you will be using the phone.

## When the service is live

Delete "Paid" and "Did you park?". The service keeps its own record and sends its own prompt. Change "Parked" to "Version 2" in the [iPhone shortcut guide](content/iphone-shortcut.md).
