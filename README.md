# ParkiPay

Never get a £100 charge at The Square car park, Richmond Hill, Bournemouth (run by SIP Car Parks since 1 December 2026).

The [technical specification](https://claude.ai/artifact/5dwA9jLkmBdZTAS1aBxWC3) is the source of truth. It is built in phases, and each phase has to earn the next.

| Phase | What | State |
| --- | --- | --- |
| 1. Phone only | iPhone shortcuts, no server: [setup guide](docs/phase-1.md) | Ready to set up on the phone |
| 2. Measure | Two working weeks, plus asking SIP about permits | Not started |
| 3. Recon | Record one manual purchase | Only if a day slips and no cheaper route works |
| 4. Auto-pay | Service, alerts and payment script | Only after phase 3 |
| 5. Retire | Switch it all off when SIP sells a permit | |

There is no code yet, on purpose: phases 1 and 2 decide whether any is needed. Never commit card details, logins or tokens here.
