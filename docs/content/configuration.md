---
title: Configuration
---

# Configuration

All settings are environment variables on the service. It checks them at start. If any is missing or malformed it refuses to run and lists every problem by name, never showing a value.

| Setting | Required | Default | Meaning |
| --- | --- | --- | --- |
| `MODE` | | `dry-run` | `dry-run` stops before paying. `live` spends money. |
| `PUBLIC_URL` | Yes | | The service's own address, with no trailing slash. Used in alert links. |
| `SERVICE_TOKEN` | Yes | | At least 32 characters. Shared with the shortcut, and signs alert links. |
| `SIP_LOCATION_ID` | Yes | | The Pay By Phone location ID on the tariff sign. The Square is `810949`. |
| `SITE_NAME` | | `The Square` | Words the confirmation must show. |
| `VEHICLE_REG` | Yes | | Spaces and case do not matter. |
| `CONTACT_EMAIL` | Yes | | Used if the card page asks for an email address. |
| `TICKET_TYPE` | | `Tickets` | Which ticket type to pick, if the car park offers several. |
| `TARIFF_HOURS` | | `10` | Session length to buy. |
| `PRICE_CEILING_PENCE` | | `1000` | Above this, nothing is bought. |
| `CARD_NUMBER` | Yes | | Spaces are fine. |
| `CARD_EXPIRY` | Yes | | `MM/YY` |
| `CARD_CVC` | Yes | | Security code. |
| `CARD_NAME` | Yes | | Name on the card. |
| `CARD_POSTCODE` | Yes | | Billing postcode. |
| `PUSHOVER_TOKEN` | Yes | | The application's token. |
| `PUSHOVER_USER` | Yes | | Your user key. |
| `WORKING_DAYS` | | `1,2,3,4,5` | 1 is Monday. |
| `NO_ARRIVAL_TIME` | | `09:30` | When to ask where the car is. |
| `SIP_ORIGIN` | | `https://payment.sipcarparks.co.uk` | Only changed by the tests. |
| `PORT` | | `8080` | |
| `DATA_DIR` | | `./data` | `/data` in the container. |

The docs site has one setting, `DOCS_PASSWORD`, in Vercel. It must be at least 16 characters, or the site stays shut.
