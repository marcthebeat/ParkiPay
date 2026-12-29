# ParkiPay, brief for Claude Code

Personal tool for one driver: buys a day's parking from SIP Car Parks, and nags until it is confirmed. Read `README.md` first, then the pages in `docs/content/` that cover what you are changing. This project is entirely separate from every other project: share no code, secrets, hosting or conventions with them.

- **Never weaken these.** `submitted_at` is written before the pay click. No purchase starts while it is set. Only a checked confirmation page, or the driver, marks a day as paid. `dry-run` is the default. The card is typed only into Worldpay.
- **Never make a real payment, set `MODE=live`, or deploy** unless asked in so many words.
- Never log, store or screenshot card values.
- Everything specific to the SIP or Worldpay pages belongs in `service/src/sip.ts`. Change the stand-in site in `service/test/sip.test.ts` with it.
- Run `npm run check && npm test` in `service/`, and `npm test && npm run build` in `docs/`, before committing.
- Change the docs in the same commit as the behaviour. Keep "What has been proved" in `docs/content/payment-script.md` honest.
