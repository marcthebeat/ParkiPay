---
title: Running it
---

# Running it

Run `fly` commands from the `service` folder, or add `--app parkipay`.

## Everyday

| Need | Do |
| --- | --- |
| See what happened | Open the link in any alert, or `GET /status` |
| Watch live | `fly logs` |
| Stop it spending money | `fly secrets set MODE=dry-run` |
| Deploy a change | `fly deploy --ha=false`, outside arrival time |
| New card | `fly secrets set CARD_NUMBER=... CARD_EXPIRY=... CARD_CVC=...` |
| Day off | Tap **I am not parked there** in the prompt |

Setting a secret restarts the service. If a purchase is running it is given 5 minutes to finish.

`fly secrets set` leaves the value in your shell history. Use `fly secrets import` and paste, if that matters to you.

## The payment script stopped working

SIP has probably changed its site. Until it is fixed, every arrival ends in a loud alert, so you are reminded but must pay by hand.

1. Open the day page. The error names the step, and the screenshot shows the page it stopped on.
2. Set `MODE=dry-run`.
3. Fix `service/src/sip.ts`. See [Payment script](/payment-script).
4. Do a dry run, then go live again.

## The card was charged but the day says NOT PAID

1. Check the bank, and SIP's receipt email.
2. If the session is real, tap **I have paid it myself**.
3. If money left with no session, contact SIP: 0333 999 7575 or info@sipcarparks.co.uk.

## A parking charge arrives anyway

The day page has the reference, times and a screenshot. Find old days with `GET /status`, or copy the whole record:

```bash
fly ssh sftp get /data/parkipay.db
```

## Backups

Fly takes daily snapshots of the volume and keeps them for a few days. Losing the volume loses the evidence for past days, but not the ability to pay.

## Retiring it

When SIP sells a permit:

1. Delete the automation on the phone.
2. Copy `/data` if you want the evidence.
3. `fly apps destroy parkipay`
4. Freeze or cancel the card.
5. Delete the Vercel project, and let the domain lapse.
