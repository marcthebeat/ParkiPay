---
title: Payment script
---

# Payment script

`service/src/sip.ts` is the only file that knows the SIP site. It drives a real browser, headless Chromium, set to London time.

## What The Square sells

Read from the SIP site on 29 December 2026. Location ID **810949**.

| Stay | Price |
| --- | --- |
| 1 hour | £2.00 |
| 2 hours | £4.00 |
| 4 hours | £6.00 |
| **10 hours** | **£7.50** |
| 12 hours | £10.00 |
| 24 hours | £15.00 |

- No permit and no multi-day ticket was on sale online for this site.
- No account or login is needed: only a registration and a card.
- Tickets can be bought up to a year ahead. A start time more than 30 minutes in the past is refused.

## Steps

1. Open `https://payment.sipcarparks.co.uk/Park.aspx?PBP=810949`.
2. Enter today's date, the time, the registration and the location ID.
3. If several ticket types are offered, pick the one named in `TICKET_TYPE`.
4. Pick the ticket labelled exactly "10 Hours". Read its price in pence.
5. Stop if the price is over the ceiling, or SIP would move the start to another day.
6. Go to checkout. Check SIP's checkout amount equals the ticket price.
7. On the Worldpay page, check the address really is Worldpay and the price is shown. Only then type the card.
8. **Dry run stops here.**
9. Record "submitted", then press pay.
10. Wait up to 5 minutes for SIP's confirmation page.
11. Check it shows a payment ID, the registration, the car park (name or location ID) and the date.

Any check that fails stops the run and raises the loud alert. The whole run is cut off after 9 minutes.

## What has been proved

| Part | State |
| --- | --- |
| SIP form, tariff and price (steps 1 to 5) | Run against the real site on 29 December 2026 |
| SIP checkout to Worldpay (step 6) | Written from SIP's own page code. Not run for real |
| Worldpay card page (step 7) | **Not seen.** Fields are matched by several likely names |
| Confirmation page (steps 10 and 11) | The payment ID and result areas are in SIP's page code. The wording is **not seen** |

The first dry run proves steps 6 and 7. The first live payment proves 10 and 11.

If the confirmation wording differs from what the script expects, the first live day can end in "NOT PAID" with a real payment ID in the message. That is the safe way round: check the bank, tap **I have paid it myself**, and adjust the check.

## Repairing it

1. Open the failed day's page. The log says "Stopped at" which site, and lists the names of the fields there. Values are never logged.
2. Selectors are in two lists at the top of `sip.ts`: `SIP` and `CARD`. Correct the one that changed.
3. Make the same change in the stand-in site in `test/sip.test.ts`, and run `npm test`.
4. Deploy in dry-run mode and trigger it once.
