import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { Engine } from './engine.ts';
import { Pushover } from './pushover.ts';
import { buildServer, signer } from './server.ts';
import { sipPurchase } from './sip.ts';
import { Store } from './store.ts';

const TICK_MS = 15_000;

const config = loadConfig(process.env);
const store = new Store(config.dataDir);
const engine = new Engine({
  config,
  store,
  notifier: new Pushover(config.pushover),
  purchase: sipPurchase(config, join(config.dataDir, 'screenshots')),
  links: signer(config).link,
});

engine.recover();
await engine.tick();
const timer = setInterval(() => void engine.tick(), TICK_MS);
const server = buildServer(config, store, engine).listen(config.port, () => {
  console.log(`ParkiPay is listening on ${config.port} in ${config.live ? 'LIVE' : 'dry-run'} mode`);
});

// A deploy must not cut off a purchase, so finish it before leaving.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close();
    clearInterval(timer);
    void (engine.running ?? Promise.resolve()).then(() => {
      store.close();
      process.exit(0);
    });
  });
}
