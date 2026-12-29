---
title: Setup
---

# Setup

Do these in order. Allow about an hour. Nothing spends money until the last step.

## 1. Accounts

- **Vercel:** buy `parkipay.app` under Domains. It runs these docs and the DNS.
- **Fly.io:** an account with a payment card and two-factor sign-in. Install the `fly` command.
- **Pushover:** install the iPhone app and note your **user key**. Create an application called ParkiPay and note its **token**. In the app, allow Critical Alerts.
- **Monzo:** the agent card, with a limit of about £40.

## 2. Docs site on Vercel

1. New Project > import `marcthebeat/ParkiPay`.
2. Set **Root Directory** to `docs`. Leave the other build settings alone.
3. Add the environment variable `DOCS_PASSWORD`, at least 16 characters, for all environments.
4. Deploy, then Settings > Domains > add `docs.parkipay.app`.
5. Open it in a private window. It must ask for the password.

## 3. Service settings

```bash
cd service && cp .env.example .env
```

Fill in `.env`, leaving `MODE=dry-run`. The location ID for The Square, `810949`, is already there. Make the token with:

```bash
openssl rand -hex 32
```

[Configuration](/configuration) explains every setting.

## 4. Service on Fly.io

Run these from the `service` folder. App names are shared across all of Fly: if `parkipay` is taken, choose another and change it in `fly.toml`, here and in step 5.

```bash
fly apps create parkipay
```

```bash
fly volumes create data --app parkipay --region lhr --size 1
```

```bash
fly secrets import --app parkipay < .env
```

```bash
fly deploy --ha=false
```

`--ha=false` matters. A second machine would have its own record of the day and could pay twice.

Delete `.env` once the secrets are in Fly.

## 5. Address

```bash
fly certs add api.parkipay.app --app parkipay
```

In Vercel, open the domain's DNS records and add a `CNAME` named `api` pointing to `parkipay.fly.dev`. When the certificate is ready, this must print `{"ok":true}`:

```bash
curl https://api.parkipay.app/healthz
```

## 6. Uptime check

Point any uptime monitor at `https://api.parkipay.app/healthz`, every 5 minutes, alerting your phone. The service cannot report its own death.

## 7. Phone

Build the [iPhone shortcut](/iphone-shortcut).

## 8. Dry run at the car park

Park, and let it all run. A good dry run ends with a loud "PARKING NOT PAID" alert saying it stopped before paying. That is correct: nothing was bought. If it stopped earlier, see [Payment script](/payment-script), because the card page has not been seen yet. Check the log on the day page shows the 10 hour ticket at the right price, and the card page was reached. **Then pay by hand** and tap **I have paid it myself**.

## 9. Go live

```bash
fly secrets set MODE=live --app parkipay
```

This restarts the service. On the first live day, check the confirmation against SIP's own receipt before you leave the car.
