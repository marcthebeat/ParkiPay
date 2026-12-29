# ParkiPay

ParkiPay buys a day's parking when the car arrives at The Square, Richmond Hill, Bournemouth, then nags until the payment is confirmed.

SIP Car Parks has run the car park since 1 December 2026. It sells no permit online, a day costs £7.50, and forgetting costs £100. ParkiPay is for one driver and one car, and is meant to be thrown away when SIP sells a permit.

**Full documentation: [docs.parkipay.app](https://docs.parkipay.app)** (password needed). The same pages are in [`docs/content`](docs/content).

> **Status, 29 December 2026: built, not yet deployed or used for a real payment.** The script has been run on SIP's real site as far as choosing the £7.50 ticket. The Worldpay card page and SIP's confirmation wording have not been seen yet, so the first dry run and the first live payment both need watching. [What has been proved](docs/content/payment-script.md#what-has-been-proved).

## How it works

```text
iPhone: CarPlay disconnects near the car park
   |  POST /arrived
Service on Fly.io: paid or attempted already today? -> stop
   |
Real browser: SIP form -> 10 hour ticket -> price check -> Worldpay
   |
Bank approval on the phone, if the bank asks
   |
Confirmation page read and checked
   |-- all correct ---> quiet "Parking paid"
   '-- anything else -> siren every minute until dealt with
```

A watchdog also asks "Is the car in the car park?" if nothing is heard by 09:30 on a working day, and warns 20 minutes before a session ends.

### The rules it keeps

1. A day counts as paid only when SIP's confirmation has been read and checked, or you say you paid.
2. Card details are submitted at most once a day. There is no automatic retry after that, even if the service restarts.
3. Nothing is bought over £10, for the wrong length of stay, or on a card page that is not Worldpay.
4. It never spends money unless `MODE=live`. The default is a dry run.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Trigger | iPhone Shortcuts, CarPlay "Disconnects" | No app to build |
| Service | TypeScript on Node, no framework | Small, and runs without a build step |
| Browser | Playwright with Chromium | SIP's form and Worldpay need a real browser |
| Hosting | One Fly.io container, London | Must hold a browser open for minutes and never sleep |
| Record | SQLite on a Fly volume | One row a day |
| Alerts | Pushover | Repeats until acknowledged, and sounds in silent mode |
| Docs | Nextra on Next.js, hosted on Vercel | Password checked on every request |
| Domain | `parkipay.app`, bought and managed in Vercel | `docs.` goes to Vercel, `api.` to Fly.io |

**Why not Vercel for everything?** The payment can wait 5 minutes for bank approval, and the watchdog runs every 15 seconds. Vercel's functions are built for short requests, so the service needs an always-on container.

## Repository

| Path | Contents |
| --- | --- |
| `service/` | The payment service |
| `service/src/engine.ts` | The rules: arrivals, one submission a day, the watchdog |
| `service/src/sip.ts` | The only file that knows the SIP and Worldpay pages |
| `service/.env.example` | Every setting |
| `service/fly.toml`, `service/Dockerfile` | Deployment |
| `docs/` | The documentation site |
| `docs/proxy.ts` | The docs password |
| `.github/workflows/check.yml` | Checks on every pull request |

## Set it up

Follow [Setup](docs/content/setup.md). In short:

1. Buy `parkipay.app` on Vercel. Open accounts with Fly.io and Pushover.
2. Import this repository into Vercel with root directory `docs`. Set `DOCS_PASSWORD` (16 characters or more) and add `docs.parkipay.app`.
3. Fill in `service/.env`, load it into Fly as secrets, and run `fly deploy --ha=false`.
4. Point `api.parkipay.app` at Fly, and an uptime monitor at `/healthz`.
5. Build the [iPhone shortcut](docs/content/iphone-shortcut.md).
6. Do a dry run at the car park, and **pay by hand that day**.
7. Set `MODE=live`, and check the first payment yourself.

## Work on it

Node 22.18 or later.

```bash
cd service && npm ci && npx playwright install chromium && npm run check && npm test
```

```bash
cd docs && npm ci && npm test && DOCS_PASSWORD=a-long-local-password npm run dev
```

The tests use a stand-in for the SIP site with the same field IDs. They never contact SIP, Worldpay or Pushover.

## When something goes wrong

| Symptom | Do |
| --- | --- |
| "PARKING NOT PAID" | Tap the alert. If it says the card may have been charged, check the bank first. Otherwise pay, then tap **I have paid it myself** |
| No message after parking | Pay by hand, then check the shortcut and `https://api.parkipay.app/healthz` |
| The same failure every day | SIP has probably changed its site: [Payment script](docs/content/payment-script.md#repairing-it) |
| It must stop spending now | `fly secrets set MODE=dry-run --app parkipay`, or freeze the card |

## Secrets

Never commit card details, tokens or passwords. The card lives only in Fly's secrets. Use a card with a low limit: that limit is the real cap on any loss. See [Security](docs/content/security.md).

## Known risks

- SIP can change its site at any time, which breaks the script until it is repaired. You would be alerted, and would pay by hand.
- SIP's terms may not allow automated purchases. This has not been settled with SIP.
- Two failures on the same morning, such as a broken script and a Pushover outage, are not covered.
