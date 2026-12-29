---
title: Security
---

# Security

## Card

- Use the Monzo agent card with a low limit, about £40. The limit is the real cap on any loss.
- Card details exist only as Fly secrets. They are not in the code, the shortcut, the database or this site.
- They are removed from error text and logs, and every form field is covered in screenshots.
- Anyone who can run commands in the Fly app can read them. Protect that account with two-factor sign-in.

## Token

- The shortcut holds `SERVICE_TOKEN`. A leaked token can trigger at most one purchase a day, for your own car, below the price ceiling.
- Alert links carry a signature for one day, not the token. Anyone with the link can see that day and press its buttons, so do not forward alerts.

To change the token, set a new one with `fly secrets set` and update the shortcut. Old alert links stop working.

## Docs

- Every request passes the password check, including scripts, page data and the search index.
- With no password set, or one under 16 characters, the site refuses everyone.
- A sign-in lasts 30 days. Changing `DOCS_PASSWORD` signs everyone out after the next deployment.
- There is no limit on guesses beyond a one second delay, so use a long random password.
- Do not put secrets in these pages. The GitHub repository holds the same text.
