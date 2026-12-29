# Phase 1: phone-only reminder

Three shortcuts and about 20 minutes. Action names can differ slightly between iOS versions.
None of this has been run on a real iPhone yet. The tests at the end are what prove it.

## Before you start

- **Trigger.** The spec says "Bluetooth or CarPlay". Use CarPlay. Apple's guide lists a Disconnects option for CarPlay, but describes the Bluetooth trigger as firing on connection only.
- **No CarPlay in the car?** Use the Arrive trigger at 22 Richmond Hill instead and skip the distance check. It will also fire when you walk past.
- **SIP page.** SIP gives each site its own page, `sipcarparks.com/<location number>`. Read the number off the sign at The Square, open the page once, and use that address below as PAY_URL. Until then use `https://www.sipcarparks.com/pay`.
- **Location.** Settings > Privacy & Security > Location Services > Shortcuts: allow it, with Precise Location on.

## 1. "Parked" (automation)

Shortcuts > Automation > + > CarPlay > **Disconnects** > **Run Immediately**. Then add, in this order:

1. **Get Current Location**
2. **Get Distance** from Current Location to `22 Richmond Hill, Bournemouth` (direct, in km)
3. **If** Distance **is less than** `0.15`
4. **Start Timer** for 5 minutes. This is the loud nag, so it comes before anything that needs an unlocked phone.
5. **Format Date**: Current Date, custom format `yyyy-MM-dd HH:mm`
6. **Append to Text File** `parking-log.txt` in the Shortcuts folder: `[Formatted Date] arrived`
7. **Show Notification**: `Pay for parking now`
8. **Open URLs**: PAY_URL
9. **End If**

## 2. "Paid" (normal shortcut, on the Home Screen)

Tap it only once the SIP confirmation page is showing.

1. **Format Date**: Current Date, custom format `yyyy-MM-dd HH:mm`
2. **Append to Text File** `parking-log.txt`: `[Formatted Date] paid`
3. **Show Notification**: `Parking logged as paid`

Then stop the timer by hand.

## 3. "Did you park?" (automation)

This catches the day "Parked" never fires. Automation > + > Time of Day > Weekly, your working days, at a time you have normally parked by > **Run Immediately**.

1. **Format Date**: Current Date, custom format `yyyy-MM-dd`
2. **Get File from Folder** `parking-log.txt`, with **Error If Not Found** off
3. **Get Text from Input**: File
4. **If** Text **contains** `[Formatted Date]`: **Stop This Shortcut**. **End If**
5. **Start Timer** for 1 minute
6. **Show Notification**: `No arrival seen. Is the car at The Square? If so, pay now.`

If the log cannot be read, this nags anyway, which is the safe way to fail.

## Tests before relying on it

- [ ] Park at The Square with the phone locked in a pocket: the timer starts and `arrived` is logged.
- [ ] Let the timer run out with the phone on silent: it is loud enough to notice.
- [ ] Disconnect CarPlay somewhere else: nothing happens.
- [ ] Run "Did you park?" with no line for today: it nags. Run it again after "Parked" has fired: it stays quiet.
- [ ] If "Parked" misses inside the car park, the location fix is probably poor. Raise `0.15` to `0.3`.

Keep paying the way you do now until every test passes.

## Phase 2: measure

Ten working days, for example Monday 4 to Friday 15 January 2027. `parking-log.txt` is the record.

- A day is **good** when `paid` is within 10 minutes of `arrived`.
- A day **slipped** when it was later, was unpaid, or only "Did you park?" caught it.

In the same two weeks:

- [ ] Ask SIP about a permit.
- [ ] Look for a permit or multi-day option on the site's page. SIP's general pay page mentions buying a permit, but that does not show The Square offers one.

| Result | Next step |
| --- | --- |
| SIP sells a permit | Buy it and stop here |
| SIP sells several days at once | Weekly calendar reminder, and stop here |
| No day slipped | Keep phase 1 and stop here |
| Any day slipped and neither cheaper route worked | Phase 3: record one manual purchase |

## Sources

Read through web search on 29 December 2026, because the pages could not be opened directly:
[Apple travel triggers](https://support.apple.com/en-gb/guide/shortcuts/apd8ebfc4e8e/ios),
[Apple setting triggers](https://support.apple.com/guide/shortcuts/apde31e9638b/ios),
[SIP pay page](https://www.sipcarparks.com/pay).
