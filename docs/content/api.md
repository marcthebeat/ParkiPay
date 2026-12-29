---
title: API and phone pages
---

# API and phone pages

## For the shortcut

These need the header `Authorization: Bearer SERVICE_TOKEN`.

### `POST /arrived`

Starts a purchase if one is allowed, and answers at once without waiting for it.

```json
{ "started": true, "message": "Buying parking now.", "status": "paying" }
```

It always returns 202 for a valid token. `started` is false when the call was ignored, and `message` says why. A wrong token gets 401.

### `GET /status`

The mode and the last 14 days, including any error text.

```bash
curl -H "Authorization: Bearer $SERVICE_TOKEN" https://api.parkipay.app/status
```

## For the phone

### `GET /day/{date}/{signature}`

The page every alert links to. It shows the status, reference, log and the last screenshot, with these buttons:

| Button | Effect |
| --- | --- |
| Open the SIP payment page | Leaves for the SIP site |
| Buy it for me now | Same as an arrival. Today only, and hidden once card details have been submitted |
| I have paid it myself | Records the day as paid by hand and stops the alerts |
| I am not parked there | Closes the day without a payment |

Opening the link never changes anything. Only pressing a button does, so a link preview cannot mark a day as paid.

## Health

`GET /healthz` returns `{"ok":true}` without a token.
