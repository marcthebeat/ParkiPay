---
title: Development
---

# Development

Node 22.18 or later. The service runs TypeScript directly, with no build step, and has one runtime dependency: Playwright.

```bash
cd service && npm ci && npx playwright install chromium
```

```bash
npm run check && npm test
```

## Layout

| Path | Contents |
| --- | --- |
| `service/src/main.ts` | Start-up and shutdown |
| `service/src/config.ts` | Settings, and removal of secrets from text |
| `service/src/engine.ts` | The rules: arrivals, one submission a day, the watchdog |
| `service/src/sip.ts` | The SIP site. The only file that knows its pages |
| `service/src/store.ts` | SQLite |
| `service/src/pushover.ts` | Alerts |
| `service/src/server.ts` | API and phone pages |
| `docs/content/` | These pages |
| `docs/proxy.ts` | The docs password |

## Docs site

```bash
cd docs && npm ci && DOCS_PASSWORD=a-long-local-password npm run dev
```

Search works only after `npm run build`, which makes the index.

`zod` is pinned in `docs/package.json` because the Nextra 4.6.1 theme fails to build with the newer version npm would otherwise choose. `npm audit` reports the pinned version. Here it only checks our own theme settings, never visitors' input. Remove the pin when Nextra supports the newer version.

The `playwright` version in `service/package.json` and the image tag in `service/Dockerfile` must match.

## Before merging

GitHub runs the type check, all tests and the docs build on every pull request. When behaviour changes, change these pages in the same commit.
