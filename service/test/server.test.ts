import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { Engine } from '../src/engine.ts';
import { buildServer, signer } from '../src/server.ts';
import { Store } from '../src/store.ts';
import { london } from '../src/time.ts';
import { ENV, FakeNotifier, testConfig } from './helpers.ts';

const config = testConfig();
const store = new Store(':memory:');
const links = signer(config);
let bought = 0;
const engine = new Engine({
  config,
  store,
  notifier: new FakeNotifier(),
  links: links.link,
  purchase: async () => {
    bought++;
    throw new Error('<b>site down</b>');
  },
});
const server = buildServer(config, store, engine);
let base = '';
before(async () => {
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());
const path = (day: string) => new URL(links.link(day)).pathname;

test('arrivals need the token and a POST', async () => {
  assert.equal((await fetch(`${base}/arrived`, { method: 'POST' })).status, 401);
  const wrong = { authorization: 'Bearer nope' };
  assert.equal((await fetch(`${base}/arrived`, { method: 'POST', headers: wrong })).status, 401);
  const right = { authorization: `Bearer ${config.token}` };
  assert.equal((await fetch(`${base}/arrived`, { headers: right })).status, 405);
  assert.equal(bought, 0);
  const ok = await fetch(`${base}/arrived`, { method: 'POST', headers: right });
  assert.equal(ok.status, 202);
  assert.equal(((await ok.json()) as { started: boolean }).started, true);
  await engine.running;
  assert.equal(bought, 1);
});

test('day pages need a valid signature, and a signature works for one day only', async () => {
  const today = london(Date.now()).day;
  store.get('2020-01-01');
  assert.equal((await fetch(base + path(today))).status, 200);
  assert.equal((await fetch(base + path(today).replace(today, '2020-01-01'))).status, 404);
  assert.equal((await fetch(`${base}/day/${today}/nope`)).status, 404);
});

test('opening a link changes nothing; pressing the button does; errors are escaped', async () => {
  const today = london(Date.now()).day;
  const html = await (await fetch(`${base}${path(today)}?do=paid`)).text();
  assert.equal(store.get(today).status, 'failed');
  assert.doesNotMatch(html, /<b>site down/);
  const done = await fetch(`${base}${path(today)}?do=paid`, { method: 'POST' });
  assert.match(await done.text(), /Paid by hand/);
  assert.equal(store.get(today).status, 'paid_manually');
});

test('configuration problems are all listed, without values', () => {
  assert.throws(
    () => loadConfig({ ...ENV, CARD_CVC: '99999', SERVICE_TOKEN: 'short' }),
    (e: Error) => /CARD_CVC/.test(e.message) && /SERVICE_TOKEN/.test(e.message) && !/99999|short/.test(e.message),
  );
  assert.equal(loadConfig({ ...ENV, MODE: '' }).live, false);
});
